"use server";

import { createAdminClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/actions";
import { getEffectiveTheatreId } from "@/lib/theatre-context";
import { createUserSchema } from "@/lib/validations/schemas";
import { revalidatePath } from "next/cache";
import { logAudit } from "@/lib/audit/logger";
import type { UserRole } from "@/types/database";

export interface ProfileWithEmail {
  id: string;
  theatre_id: string;
  role: UserRole;
  full_name: string | null;
  active: boolean;
  permissions: string[];
  created_at: string;
  email?: string; 
}

async function getAccountsScope() {
  const session = await getCurrentProfile();
  if (!session) return null;

  const { role, permissions, theatre_id } = session.profile;
  const isSuperAdmin = role === "super_admin";
  const isAccountsAdmin = role === "admin" && permissions?.includes("accounts");

  if (!isSuperAdmin && !isAccountsAdmin) return null;

  const effectiveTheatreId = isSuperAdmin
    ? await getEffectiveTheatreId() // null = All Theatres
    : theatre_id;

  return { session, isSuperAdmin, effectiveTheatreId };
}

export async function getProfiles(): Promise<ProfileWithEmail[]> {
  const scope = await getAccountsScope();
  if (!scope) return [];

  const admin = await createAdminClient();
  let query = admin
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });

  if (scope.effectiveTheatreId !== null) {
    query = query.eq("theatre_id", scope.effectiveTheatreId);
  }

  const { data, error } = await query;

  if (error) {
    console.error("getProfiles error:", error);
    return [];
  }

  return (data || []) as ProfileWithEmail[];
}

export async function toggleProfileActive(profileId: string, currentStatus: boolean) {
  const scope = await getAccountsScope();
  if (!scope) {
    return { error: "Unauthorized" };
  }

  // Prevent self-deactivation
  if (profileId === scope.session.user.id) {
    return { error: "You cannot deactivate your own account" };
  }

  const admin = await createAdminClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query = (admin as any)
    .from("profiles")
    .update({ active: !currentStatus, updated_at: new Date().toISOString() })
    .eq("id", profileId);

  if (scope.effectiveTheatreId !== null) {
    query = query.eq("theatre_id", scope.effectiveTheatreId);
  }
  if (!scope.isSuperAdmin) {
    query = query.neq("role", "super_admin");
  }

  const { error } = await query;

  if (error) {
    return { error: error.message };
  }

  await logAudit({
    userId: scope.session.user.id,
    action: currentStatus ? "account.disabled" : "account.enabled",
    entityType: "profile",
    entityId: profileId,
  });

  revalidatePath("/dashboard/super-admin/accounts");
  return {};
}

export async function updateProfileRole(profileId: string, newRole: UserRole) {
  const scope = await getAccountsScope();
  if (!scope) {
    return { error: "Unauthorized" };
  }

  if (newRole === "super_admin") {
    return { error: "Super admin role cannot be assigned via the dashboard." };
  }

  // Prevent self-demotion
  if (profileId === scope.session.user.id) {
    return { error: "You cannot demote your own super admin role" };
  }

  const admin = await createAdminClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query = (admin as any)
    .from("profiles")
    .update({ role: newRole, updated_at: new Date().toISOString() })
    .eq("id", profileId);

  if (scope.effectiveTheatreId !== null) {
    query = query.eq("theatre_id", scope.effectiveTheatreId);
  }
  if (!scope.isSuperAdmin) {
    query = query.neq("role", "super_admin");
  }

  const { error } = await query;

  if (error) {
    return { error: error.message };
  }

  await logAudit({
    userId: scope.session.user.id,
    action: "account.updated",
    entityType: "profile",
    entityId: profileId,
    metadata: { role: newRole }
  });

  revalidatePath("/dashboard/super-admin/accounts");
  return {};
}

export async function updateProfilePermissions(profileId: string, permissions: string[]) {
  const scope = await getAccountsScope();
  if (!scope) {
    return { error: "Unauthorized" };
  }

  const admin = await createAdminClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query = (admin as any)
    .from("profiles")
    .update({ permissions, updated_at: new Date().toISOString() })
    .eq("id", profileId);

  if (scope.effectiveTheatreId !== null) {
    query = query.eq("theatre_id", scope.effectiveTheatreId);
  }
  if (!scope.isSuperAdmin) {
    query = query.neq("role", "super_admin");
  }

  const { error } = await query;

  if (error) {
    return { error: error.message };
  }

  await logAudit({
    userId: scope.session.user.id,
    action: "account.updated",
    entityType: "profile",
    entityId: profileId,
    metadata: { permissions }
  });

  revalidatePath("/dashboard/super-admin/accounts");
  return {};
}

/**
 * Server action: create a new staff account for a theatre.
 * Super admin (or admin with accounts permission, scoped to their own theatre).
 */
export async function createStaffAccount(params: {
  email: string;
  password: string;
  role: "menu" | "admin";
  full_name: string;
  permissions: string[];
  theatre_id: string;
}): Promise<{ error?: string }> {
  try {
    const scope = await getAccountsScope();
    if (!scope) {
      return { error: "Unauthorized" };
    }

    // Validate input
    const parsed = createUserSchema.safeParse({
      email: params.email,
      password: params.password,
      role: params.role,
      full_name: params.full_name,
    });
    if (!parsed.success) {
      return { error: parsed.error.issues[0].message };
    }

    const rawTheatreId = params.theatre_id?.trim();
    const targetTheatreId = scope.isSuperAdmin
      ? (rawTheatreId && rawTheatreId !== "all"
          ? rawTheatreId
          : scope.effectiveTheatreId || scope.session.profile.theatre_id)
      : scope.session.profile.theatre_id;

    const adminClient = await createAdminClient();

    // 1. Create auth user
    const { data: newUser, error: createError } = await adminClient.auth.admin.createUser({
      email: parsed.data.email,
      password: parsed.data.password,
      email_confirm: true,
    });

    if (createError || !newUser.user) {
      return { error: createError?.message ?? "Failed to create user." };
    }

    // 2. Insert profile row
    const profilePayload = {
      id: newUser.user.id,
      theatre_id: targetTheatreId,
      role: parsed.data.role,
      full_name: parsed.data.full_name,
      active: true,
      permissions: params.permissions ?? [],
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error: profileError } = await adminClient.from("profiles").insert(profilePayload as any);

    if (profileError) {
      await adminClient.auth.admin.deleteUser(newUser.user.id);
      return { error: profileError.message || "Failed to create user profile." };
    }

    await logAudit({
      userId: scope.session.user.id,
      action: "account.created",
      entityType: "profiles",
      entityId: newUser.user.id,
      metadata: { email: parsed.data.email, role: parsed.data.role, theatre_id: targetTheatreId },
    });

    revalidatePath("/dashboard/super-admin/accounts");
    return {};
  } catch (err) {
    console.error("createStaffAccount error:", err);
    return { error: err instanceof Error ? err.message : "Failed to create account." };
  }
}
