"use client";

import { useState, useTransition } from "react";
import {
  ProfileWithEmail,
  toggleProfileActive,
  updateProfileRole,
  createStaffAccount,
  updateProfilePermissions,
} from "@/lib/admin/account-actions";
import { UserRole } from "@/types/database";
import { format } from "date-fns";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  User,
  AlertCircle,
  UserPlus,
  X,
  Eye,
  EyeOff,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Shield,
  Wrench,
  Settings2,
} from "lucide-react";

interface AccountsClientProps {
  initialProfiles: ProfileWithEmail[];
  currentUserId: string;
  theatres?: { id: string; name: string }[];
  effectiveTheatreId?: string;
  isAllTheatresView?: boolean;
}

const ROLE_META: Record<
  UserRole,
  { label: string; icon: React.ReactNode; color: string }
> = {
  super_admin: {
    label: "Super Admin",
    icon: <ShieldCheck className="w-3.5 h-3.5" />,
    color: "text-amber-600",
  },
  admin: {
    label: "Admin",
    icon: <Shield className="w-3.5 h-3.5" />,
    color: "text-blue-600",
  },
  menu: {
    label: "Menu Manager",
    icon: <Wrench className="w-3.5 h-3.5" />,
    color: "text-slate-400",
  },
};

const PERMISSIONS_META = [
  { id: "live_orders", label: "Live Orders", desc: "Manage incoming orders" },
  { id: "menu", label: "Menu", desc: "Manage products & categories" },
  { id: "revenue", label: "Revenue", desc: "View sales & revenue metrics" },
  { id: "accounts", label: "Accounts", desc: "Manage staff accounts" },
  { id: "audit_logs", label: "Audit Logs", desc: "View system audit history" },
  { id: "qr_codes", label: "QR Codes", desc: "Generate table QR codes" },
];

// ─── Create Staff Modal ───────────────────────────────────────────────────────

function CreateStaffModal({ onClose, theatres, defaultTheatreId }: { onClose: () => void, theatres?: {id:string, name:string}[], defaultTheatreId?: string }) {
  const [isPending, startTransition] = useTransition();
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    role: "admin" as "admin" | "menu",
    permissions: ["live_orders", "menu", "qr_codes"] as string[],
    theatre_id: defaultTheatreId || (theatres && theatres.length > 0 ? theatres[0].id : ""),
  });

  const set =
    (key: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const togglePermission = (permId: string) => {
    setForm((prev) => {
      const perms = prev.permissions.includes(permId)
        ? prev.permissions.filter((p) => p !== permId)
        : [...prev.permissions, permId];
      return { ...prev, permissions: perms };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (form.role === "admin" && form.permissions.length === 0) {
      setError("Please select at least one permission for the admin role.");
      return;
    }

    startTransition(async () => {
      try {
        setError(null);
        const res = await createStaffAccount(form);
        if (res?.error) {
          setError(res.error);
        } else {
          setSuccess(true);
          setTimeout(onClose, 1400);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to create account. Please try again.");
      }
    });
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-white/20 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="relative w-full max-w-md rounded-2xl border border-slate-200/80 bg-white shadow-2xl shadow-black/60 animate-in fade-in zoom-in-95 duration-200 overflow-hidden flex flex-col max-h-[90vh]">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-5 border-b border-slate-200 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
                <UserPlus className="w-4 h-4 text-amber-600" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-800">
                  Create Staff Account
                </h2>
                <p className="text-xs text-slate-500">
                  New user can sign in immediately
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="overflow-y-auto">
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {success ? (
                <div className="flex flex-col items-center gap-3 py-6">
                  <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                    <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                  </div>
                  <p className="text-emerald-600 font-semibold text-sm">
                    Account created successfully!
                  </p>
                </div>
              ) : (
                <>
                  {error && (
                    <div className="flex items-start gap-2.5 rounded-lg bg-red-50 border border-red-500/30 px-4 py-3">
                      <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                      <p className="text-sm text-red-600">{error}</p>
                    </div>
                  )}

                  {/* Full Name */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      Full Name
                    </Label>
                    <Input
                      required
                      value={form.full_name}
                      onChange={set("full_name")}
                      placeholder="e.g. Priya Sharma"
                      className="bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-600 focus:border-amber-500/50"
                    />
                  </div>

                  {/* Email */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      Email Address
                    </Label>
                    <Input
                      required
                      type="email"
                      value={form.email}
                      onChange={set("email")}
                      placeholder="staff@example.com"
                      className="bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-600 focus:border-amber-500/50"
                    />
                  </div>

                  {/* Password */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      Password
                    </Label>
                    <div className="relative">
                      <Input
                        required
                        type={showPass ? "text" : "password"}
                        value={form.password}
                        onChange={set("password")}
                        placeholder="Enter password (min 6 characters)"
                        className="bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-600 focus:border-amber-500/50 pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-600"
                      >
                        {showPass ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Minimum 6 characters. Any characters are accepted.
                    </p>
                  </div>

                  {/* Role */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      Role
                    </Label>
                    <select
                      value={form.role}
                      onChange={set("role")}
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-sm outline-none focus:border-amber-500/50 transition-colors"
                    >
                      <option value="admin">Admin — granular permissions</option>
                      <option value="menu">Menu Manager — menu editing only</option>
                    </select>
                  </div>

                  {/* Theatre (Super Admin Only) */}
                  {theatres && theatres.length > 0 && (
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                        Theatre
                      </Label>
                      <select
                        value={form.theatre_id}
                        onChange={set("theatre_id")}
                        className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-sm outline-none focus:border-amber-500/50 transition-colors"
                      >
                        {theatres.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {form.role === "admin" && (
                    <div className="space-y-3 pt-2">
                      <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                        Permissions
                      </Label>
                      <div className="grid grid-cols-2 gap-2">
                        {PERMISSIONS_META.map((perm) => (
                          <div
                            key={perm.id}
                            className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                              form.permissions.includes(perm.id)
                                ? "bg-amber-500/10 border-amber-500/30"
                                : "bg-slate-50 border-slate-200 hover:bg-slate-50"
                            }`}
                            onClick={() => togglePermission(perm.id)}
                          >
                            <Checkbox
                              checked={form.permissions.includes(perm.id)}
                              onCheckedChange={() => togglePermission(perm.id)}
                              className="mt-0.5"
                            />
                            <div className="space-y-0.5 min-w-0">
                              <p className="text-xs font-medium text-slate-800">
                                {perm.label}
                              </p>
                              <p className="text-[10px] text-slate-500 leading-tight">
                                {perm.desc}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Submit */}
                  <Button
                    type="submit"
                    disabled={isPending}
                    className="w-full bg-amber-500 hover:bg-amber-600 text-black font-bold mt-4"
                  >
                    {isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Creating account…
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-4 h-4 mr-2" />
                        Create Account
                      </>
                    )}
                  </Button>
                </>
              )}
            </form>
          </div>
        </div>
      </div>
    </>
  );
}

// ─── Edit Permissions Modal ───────────────────────────────────────────────────

function EditPermissionsModal({
  profile,
  onClose,
}: {
  profile: ProfileWithEmail;
  onClose: () => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<string[]>(profile.permissions || []);

  const togglePermission = (permId: string) => {
    setPermissions((prev) =>
      prev.includes(permId)
        ? prev.filter((p) => p !== permId)
        : [...prev, permId]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (permissions.length === 0) {
      setError("Please select at least one permission for the admin role.");
      return;
    }
    startTransition(async () => {
      try {
        setError(null);
        const res = await updateProfilePermissions(profile.id, permissions);
        if (res?.error) setError(res.error);
        else onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to update permissions.");
      }
    });
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-white/20 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="relative w-full max-w-sm rounded-2xl border border-slate-200/80 bg-white shadow-2xl shadow-black/60 animate-in fade-in zoom-in-95 duration-200">
          <div className="flex items-center justify-between px-6 py-5 border-b border-slate-200">
            <div>
              <h2 className="text-base font-bold text-slate-800">Edit Permissions</h2>
              <p className="text-xs text-slate-500">
                {profile.full_name || profile.id.substring(0, 8)}
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {error && (
              <div className="flex items-start gap-2.5 rounded-lg bg-red-50 border border-red-500/30 px-4 py-3">
                <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                <p className="text-sm text-red-600">{error}</p>
              </div>
            )}

            <div className="space-y-3">
              {PERMISSIONS_META.map((perm) => (
                <div
                  key={perm.id}
                  className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                    permissions.includes(perm.id)
                      ? "bg-amber-500/10 border-amber-500/30"
                      : "bg-slate-50 border-slate-200 hover:bg-slate-50"
                  }`}
                  onClick={() => togglePermission(perm.id)}
                >
                  <Checkbox
                    checked={permissions.includes(perm.id)}
                    onCheckedChange={() => togglePermission(perm.id)}
                    className="mt-0.5"
                  />
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-sm font-medium text-slate-800">{perm.label}</p>
                    <p className="text-xs text-slate-500">{perm.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 flex gap-3">
              <Button
                type="button"
                variant="outline"
                className="w-full border-slate-200 hover:bg-slate-50"
                onClick={onClose}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="w-full bg-amber-500 hover:bg-amber-600 text-black font-bold"
              >
                {isPending ? "Saving…" : "Save Changes"}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function AccountsClient({
  initialProfiles,
  currentUserId,
  theatres,
  effectiveTheatreId,
  isAllTheatresView,
}: AccountsClientProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [editingPermissions, setEditingPermissions] = useState<ProfileWithEmail | null>(null);
  const theatreNameMap = new Map((theatres ?? []).map((t) => [t.id, t.name]));

  const handleToggleActive = (profileId: string, currentStatus: boolean) => {
    startTransition(async () => {
      try {
        setError(null);
        const res = await toggleProfileActive(profileId, currentStatus);
        if (res?.error) setError(res.error);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to update account status.");
      }
    });
  };

  const handleRoleChange = (profileId: string, newRole: UserRole) => {
    startTransition(async () => {
      try {
        setError(null);
        const res = await updateProfileRole(profileId, newRole);
        if (res?.error) setError(res.error);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to update role.");
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Create modal */}
      {showCreate && (
        <CreateStaffModal 
          onClose={() => setShowCreate(false)} 
          theatres={theatres}
          defaultTheatreId={effectiveTheatreId}
        />
      )}

      {/* Permissions modal */}
      {editingPermissions && (
        <EditPermissionsModal
          profile={editingPermissions}
          onClose={() => setEditingPermissions(null)}
        />
      )}

      {/* Error banner */}
      {error && (
        <div className="flex items-start gap-2.5 rounded-lg bg-red-50 border border-red-500/30 px-4 py-3">
          <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" />
          <p className="text-sm text-red-600">{error}</p>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">
          {initialProfiles.length} account
          {initialProfiles.length !== 1 ? "s" : ""}{" "}
          {isAllTheatresView ? "across all theatres" : "in this theatre"}
        </p>
        <Button
          onClick={() => setShowCreate(true)}
          className="bg-amber-500 hover:bg-amber-600 text-black font-bold h-9 text-sm"
        >
          <UserPlus className="w-4 h-4 mr-2" />
          Add Staff
        </Button>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden backdrop-blur-md">
        <Table>
          <TableHeader className="bg-white">
            <TableRow className="border-slate-200 hover:bg-transparent">
              <TableHead className="text-slate-400 text-xs tracking-wider uppercase font-medium">
                User
              </TableHead>
              <TableHead className="text-slate-400 text-xs tracking-wider uppercase font-medium">
                Role
              </TableHead>
              <TableHead className="text-slate-400 text-xs tracking-wider uppercase font-medium text-center">
                Status
              </TableHead>
              <TableHead className="text-slate-400 text-xs tracking-wider uppercase font-medium">
                Joined
              </TableHead>
              <TableHead className="text-slate-400 text-xs tracking-wider uppercase font-medium text-right">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {initialProfiles.length === 0 ? (
              <TableRow className="border-slate-200 hover:bg-transparent">
                <TableCell
                  colSpan={5}
                  className="h-32 text-center text-slate-500"
                >
                  No accounts yet.{" "}
                  <button
                    onClick={() => setShowCreate(true)}
                    className="text-amber-600 hover:underline"
                  >
                    Create the first one →
                  </button>
                </TableCell>
              </TableRow>
            ) : (
              initialProfiles.map((profile) => {
                const isMe = profile.id === currentUserId;
                const roleMeta = ROLE_META[profile.role];

                return (
                  <TableRow
                    key={profile.id}
                    className="border-slate-200 hover:bg-slate-50 transition-colors"
                  >
                    {/* User */}
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center border border-slate-200 shrink-0">
                          <User className="w-4 h-4 text-slate-400" />
                        </div>
                        <div>
                          <div className="text-sm font-medium text-slate-700 flex items-center gap-1.5 flex-wrap">
                            {profile.full_name || "Unknown User"}
                            {isMe && (
                              <span className="text-[10px] bg-slate-50 text-slate-400 px-1.5 py-0.5 rounded">
                                YOU
                              </span>
                            )}
                            {isAllTheatresView && theatreNameMap.get(profile.theatre_id) && (
                              <span className="text-[10px] font-semibold bg-amber-500/10 text-amber-700 border border-amber-500/20 px-1.5 py-0.5 rounded">
                                {theatreNameMap.get(profile.theatre_id)}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 font-mono">
                            {profile.id.substring(0, 8)}…
                          </div>
                        </div>
                      </div>
                    </TableCell>

                    {/* Role selector */}
                    <TableCell>
                      {profile.role === "super_admin" ? (
                        <div className={`flex items-center gap-1.5 px-3 h-8 ${roleMeta.color}`}>
                          {roleMeta.icon}
                          <span className="text-xs">{roleMeta.label}</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <Select
                            value={profile.role}
                            onValueChange={(val) =>
                              handleRoleChange(profile.id, val as UserRole)
                            }
                            disabled={isPending || isMe}
                          >
                            <SelectTrigger className="w-[160px] h-8 text-xs bg-slate-50 border-slate-200 text-slate-700">
                              <SelectValue>
                                <span
                                  className={`flex items-center gap-1.5 ${ROLE_META[profile.role as UserRole].color}`}
                                >
                                  {ROLE_META[profile.role as UserRole].icon}
                                  {ROLE_META[profile.role as UserRole].label}
                                </span>
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent className="bg-slate-50 border-slate-200">
                              {(
                                Object.entries(ROLE_META) as [
                                  UserRole,
                                  (typeof ROLE_META)[UserRole]
                                ][]
                              )
                                .filter(([role]) => role !== "super_admin")
                                .map(([role, meta]) => (
                                <SelectItem
                                  key={role}
                                  value={role}
                                  className="text-slate-800 hover:bg-slate-100"
                                >
                                  <span
                                    className={`flex items-center gap-1.5 ${meta.color}`}
                                  >
                                    {meta.icon}
                                    {meta.label}
                                  </span>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>

                          {profile.role === "admin" && (
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8 bg-slate-50 border-slate-200 text-slate-400 hover:text-slate-800"
                              onClick={() => setEditingPermissions(profile)}
                              title="Edit Permissions"
                            >
                              <Settings2 className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      )}
                    </TableCell>

                    {/* Status badge */}
                    <TableCell className="text-center">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${
                          profile.active
                            ? "bg-emerald-50 text-emerald-600 border-emerald-200"
                            : "bg-red-50 text-red-600 border-red-500/20"
                        }`}
                      >
                        {profile.active ? "Active" : "Suspended"}
                      </span>
                    </TableCell>

                    {/* Joined */}
                    <TableCell className="text-sm text-slate-400">
                      {format(new Date(profile.created_at), "MMM d, yyyy")}
                    </TableCell>

                    {/* Actions */}
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isPending || isMe}
                        onClick={() =>
                          handleToggleActive(profile.id, profile.active)
                        }
                        className={`h-8 text-xs ${
                          profile.active
                            ? "border-red-500/30 text-red-600 hover:bg-red-50"
                            : "border-emerald-500/30 text-emerald-600 hover:bg-emerald-50"
                        }`}
                      >
                        {profile.active ? "Suspend" : "Activate"}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
