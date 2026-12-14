import { Metadata } from "next";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getCurrentProfile } from "@/lib/auth/actions";
import { getProfiles } from "@/lib/admin/account-actions";
import { getAllTheatres, THEATRE_COOKIE } from "@/lib/theatre-context";
import { AccountsClient } from "./accounts-client";

export const metadata: Metadata = {
  title: "Accounts Management | CineBites",
  description: "Manage staff accounts and roles",
};

export const dynamic = "force-dynamic";

export default async function AccountsPage() {
  const session = await getCurrentProfile();
  
  if (!session) {
    redirect("/auth/login");
  }

  const { role, permissions, theatre_id } = session.profile;
  const hasAccess = 
    role === "super_admin" || 
    (role === "admin" && permissions?.includes("accounts"));

  if (!hasAccess) {
    redirect("/auth/unauthorized");
  }

  const cookieStore = await cookies();
  const cookieVal = cookieStore.get(THEATRE_COOKIE)?.value;
  const effectiveTheatreId = role === "super_admin"
    ? (!cookieVal || cookieVal === "all" ? null : cookieVal)
    : theatre_id;
  const defaultTheatreId = effectiveTheatreId ?? theatre_id;

  const [profiles, theatres] = await Promise.all([
    getProfiles(),
    role === "super_admin" ? getAllTheatres() : Promise.resolve([]),
  ]);

  return (
    <div className="p-6 md:p-10 space-y-8 max-w-5xl mx-auto">
      <div>
        <h1 className="text-3xl font-display font-bold tracking-tight text-slate-900 mb-2">
          Accounts Management
        </h1>
        <p className="text-slate-500">
          Manage staff access, roles, and suspend accounts.
        </p>
      </div>

      <AccountsClient 
        initialProfiles={profiles} 
        currentUserId={session.user.id} 
        theatres={theatres}
        effectiveTheatreId={defaultTheatreId}
        isAllTheatresView={role === "super_admin" && effectiveTheatreId === null}
      />
    </div>
  );
}
