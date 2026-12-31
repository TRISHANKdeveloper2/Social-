"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  ArrowLeft,
  Building2,
  CalendarClock,
  CheckCircle2,
  Eye,
  EyeOff,
  FolderKanban,
  KeyRound,
  Layers,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { formatRoleLabel } from "@/components/user-menu";
import ChannelAccessSelector from "@/components/admin/channel-access-selector";
import type { CustomRoleRow } from "@/components/admin/roles-tab";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

interface UserDetailResponse {
  user: {
    id: string;
    name: string;
    email: string;
    role: "super_admin" | "admin" | "user";
    plan: "free" | "pro" | "premium";
    status: "active" | "suspended";
    avatarUrl: string | null;
    organizationId: string | null;
    organizationName: string | null;
    organization_allowed_channels: string[] | null;
    customRoleId: string | null;
    customRoleName: string | null;
    maxWorkspaces: number;
    allowed_channels: string[] | null;
    lastLoginAt: string | null;
    createdAt: string;
  };
  stats: {
    workspaceCount: number;
    postsCount: number;
    connectedChannelsCount: number;
  };
  workspaces: {
    id: string;
    name: string;
    slug: string;
    description: string;
    isDefault: boolean;
    createdAt: string | null;
  }[];
}

interface AdminOrgRow {
  id: string;
  name: string;
  plan: string;
}

function getInitials(name?: string, email?: string) {
  if (name && name.trim()) {
    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || "")
      .join("");
  }
  return (email?.[0] || "U").toUpperCase();
}

export default function AdminUserEditPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user: actor, isLoading: authLoading } = useAuth();
  const userId = params?.id;

  const isAdmin = actor?.role === "admin" || actor?.role === "super_admin";
  const isSuperAdmin = actor?.role === "super_admin";

  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [emailDraft, setEmailDraft] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [roleDraft, setRoleDraft] = useState<"user" | "admin" | "super_admin" | null>(null);
  const [planDraft, setPlanDraft] = useState<"free" | "pro" | "premium" | null>(null);
  const [statusDraft, setStatusDraft] = useState<"active" | "suspended" | null>(null);
  const [organizationIdDraft, setOrganizationIdDraft] = useState<string | null>(null);
  const [customRoleIdDraft, setCustomRoleIdDraft] = useState<string | null>(null);
  const [maxWorkspacesDraft, setMaxWorkspacesDraft] = useState<string | null>(null);
  const [allowedChannelsDraft, setAllowedChannelsDraft] = useState<string[] | null | undefined>(undefined);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const {
    data,
    isPending,
    isError,
    error,
  } = useQuery<UserDetailResponse>({
    queryKey: ["admin-user", userId],
    enabled: Boolean(userId && isAdmin),
    queryFn: async () => {
      const res = await fetch(`/api/admin/users/${userId}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load user");
      return json;
    },
  });

  const { data: orgsData } = useQuery<{ organizations: AdminOrgRow[] }>({
    queryKey: ["admin-orgs"],
    enabled: Boolean(isSuperAdmin),
    queryFn: async () => {
      const res = await fetch("/api/admin/organizations");
      if (!res.ok) throw new Error("Failed to load organizations");
      return res.json();
    },
  });

  const { data: rolesData } = useQuery<{ roles: CustomRoleRow[] }>({
    queryKey: ["admin-roles"],
    enabled: Boolean(isAdmin),
    queryFn: async () => {
      const res = await fetch("/api/admin/roles");
      if (!res.ok) throw new Error("Failed to load roles");
      return res.json();
    },
  });

  const targetUser = data?.user;
  const name = nameDraft ?? targetUser?.name ?? "";
  const email = emailDraft ?? targetUser?.email ?? "";
  const role = roleDraft ?? targetUser?.role ?? "user";
  const plan = planDraft ?? targetUser?.plan ?? "free";
  const status = statusDraft ?? targetUser?.status ?? "active";
  const organizationId = organizationIdDraft ?? targetUser?.organizationId ?? "none";
  const customRoleId = customRoleIdDraft ?? targetUser?.customRoleId ?? "none";
  const maxWorkspaces = maxWorkspacesDraft ?? String(targetUser?.maxWorkspaces ?? 1);
  const allowedChannels =
    allowedChannelsDraft !== undefined
      ? allowedChannelsDraft
      : Array.isArray(targetUser?.allowed_channels)
        ? targetUser.allowed_channels
        : null;

  const setName = setNameDraft;
  const setEmail = setEmailDraft;
  const setRole = setRoleDraft;
  const setPlan = setPlanDraft;
  const setStatus = setStatusDraft;
  const setOrganizationId = setOrganizationIdDraft;
  const setCustomRoleId = setCustomRoleIdDraft;
  const setMaxWorkspaces = setMaxWorkspacesDraft;
  const setAllowedChannels = setAllowedChannelsDraft;

  const resetDrafts = () => {
    setNameDraft(null);
    setEmailDraft(null);
    setRoleDraft(null);
    setPlanDraft(null);
    setStatusDraft(null);
    setOrganizationIdDraft(null);
    setCustomRoleIdDraft(null);
    setMaxWorkspacesDraft(null);
    setAllowedChannelsDraft(undefined);
    setNewPassword("");
  };

  const isSelf = Boolean(targetUser && actor && targetUser.id === actor.id);
  const canEditTarget =
    isSuperAdmin ||
    Boolean(
      targetUser &&
        targetUser.role === "user" &&
        targetUser.organizationId === actor?.organizationId
    );

  const availableRoles = (rolesData?.roles ?? []).filter((r) => {
    if (organizationId === "none") return true;
    return r.organizationId === organizationId;
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const trimmedName = name.trim();
      const trimmedEmail = email.trim().toLowerCase();
      if (trimmedName.length < 2) {
        throw new Error("Name must be at least 2 characters");
      }
      if (!trimmedEmail || !trimmedEmail.includes("@")) {
        throw new Error("Please enter a valid email address");
      }
      if (newPassword && newPassword.length < 6) {
        throw new Error("New password must be at least 6 characters");
      }

      const parsedWs = Number.parseInt(maxWorkspaces, 10);
      if (Number.isNaN(parsedWs) || parsedWs < -1 || parsedWs > 1000) {
        throw new Error("Max workspaces must be between -1 and 1000");
      }

      const payload: Record<string, unknown> = {
        name: trimmedName,
        email: trimmedEmail,
        status,
        maxWorkspaces: parsedWs,
        customRoleId: customRoleId === "none" ? null : customRoleId,
      };

      if (newPassword) {
        payload.password = newPassword;
      }

      if (isSuperAdmin) {
        if (!isSelf) {
          payload.role = role;
        }
        payload.plan = plan;
        payload.organizationId = organizationId === "none" ? null : organizationId;
        payload.allowed_channels = role === "super_admin" ? null : allowedChannels;
      }

      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update user");
      return json;
    },
    onSuccess: () => {
      toast.success("User updated successfully");
      resetDrafts();
      queryClient.invalidateQueries({ queryKey: ["admin-user", userId] });
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete user");
      return json;
    },
    onSuccess: () => {
      toast.success("User deleted");
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      router.push("/admin");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (authLoading || (isAdmin && isPending)) {
    return (
      <div className="flex items-center justify-center h-72">
        <Spinner />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-3">
        <ShieldAlert className="size-10 mx-auto text-destructive" />
        <h2 className="text-xl font-semibold">Access Restricted</h2>
        <p className="text-sm text-muted-foreground">
          You need Admin or Super Admin permissions to edit users.
        </p>
        <Button asChild variant="outline" className="mt-2">
          <Link href="/schedule">Back to Schedule</Link>
        </Button>
      </div>
    );
  }

  if (isError || !targetUser) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-3">
        <ShieldAlert className="size-10 mx-auto text-destructive" />
        <h2 className="text-xl font-semibold">User Not Found</h2>
        <p className="text-sm text-muted-foreground">
          {(error as Error)?.message || "We could not load this user account."}
        </p>
        <Button asChild variant="outline" className="mt-2">
          <Link href="/admin">
            <ArrowLeft className="size-4 mr-1.5" />
            Back to Admin Panel
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-5xl mx-auto px-4 py-5 sm:px-6 space-y-6 pb-24">
      {/* Top Breadcrumb + Back */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button asChild variant="ghost" size="sm" className="w-fit -ml-2 gap-1.5">
          <Link href="/admin">
            <ArrowLeft className="size-4" />
            <span>Back to Users</span>
          </Link>
        </Button>

        <div className="flex items-center gap-2">
          {!isSelf && canEditTarget && (
            <Button
              variant="outline"
              size="sm"
              className="text-destructive hover:text-destructive hover:bg-destructive/10 gap-1.5"
              onClick={() => setDeleteDialogOpen(true)}
            >
              <Trash2 className="size-3.5" />
              <span>Delete</span>
            </Button>
          )}
          <Button
            size="sm"
            className="gap-1.5"
            disabled={!canEditTarget || saveMutation.isPending}
            onClick={() => saveMutation.mutate()}
          >
            {saveMutation.isPending ? (
              <Spinner className="size-3.5" />
            ) : (
              <Save className="size-3.5" />
            )}
            <span>Save Changes</span>
          </Button>
        </div>
      </div>

      {/* User Hero Card */}
      <Card className="liquid-glass-card border-0 overflow-hidden">
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4 min-w-0">
              <div className="flex size-14 sm:size-16 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary text-lg sm:text-xl font-semibold ring-1 ring-primary/20">
                {getInitials(targetUser.name, targetUser.email)}
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-semibold tracking-tight truncate">
                    {targetUser.name}
                  </h2>
                  {isSelf && (
                    <Badge variant="outline" className="text-[10px]">
                      You
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground truncate">
                  {targetUser.email}
                </p>
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <Badge variant="secondary" className="text-[11px]">
                    {formatRoleLabel(targetUser.role)}
                  </Badge>
                  <Badge variant="outline" className="capitalize text-[11px]">
                    {targetUser.plan} plan
                  </Badge>
                  <Badge
                    variant={targetUser.status === "active" ? "outline" : "destructive"}
                    className={cn(
                      "text-[11px] gap-1",
                      targetUser.status === "active" &&
                        "text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                    )}
                  >
                    {targetUser.status === "active" && (
                      <CheckCircle2 className="size-3" />
                    )}
                    <span className="capitalize">{targetUser.status}</span>
                  </Badge>
                </div>
              </div>
            </div>

            <div className="text-xs text-muted-foreground space-y-1 sm:text-right shrink-0">
              <p>
                Joined{" "}
                <span className="font-medium text-foreground font-mono">
                  {format(new Date(targetUser.createdAt), "MMM d, yyyy")}
                </span>
              </p>
              <p>
                Last login:{" "}
                <span className="font-medium text-foreground font-mono">
                  {targetUser.lastLoginAt
                    ? format(new Date(targetUser.lastLoginAt), "MMM d, h:mm a")
                    : "Never"}
                </span>
              </p>
            </div>
          </div>

          {/* Quick Stats */}
          <div className="mt-5 grid grid-cols-3 gap-3 border-t border-border/60 pt-4">
            <div className="rounded-xl bg-muted/40 px-3 py-2.5">
              <p className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <FolderKanban className="size-3" />
                Workspaces
              </p>
              <p className="mt-0.5 text-lg font-semibold font-mono tabular-nums">
                {data.stats.workspaceCount}
                <span className="text-xs text-muted-foreground font-normal">
                  {" "}
                  / {targetUser.maxWorkspaces === -1 ? "∞" : targetUser.maxWorkspaces}
                </span>
              </p>
            </div>
            <div className="rounded-xl bg-muted/40 px-3 py-2.5">
              <p className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <CalendarClock className="size-3" />
                Posts
              </p>
              <p className="mt-0.5 text-lg font-semibold font-mono tabular-nums">
                {data.stats.postsCount}
              </p>
            </div>
            <div className="rounded-xl bg-muted/40 px-3 py-2.5">
              <p className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <Layers className="size-3" />
                Channels
              </p>
              <p className="mt-0.5 text-lg font-semibold font-mono tabular-nums">
                {data.stats.connectedChannelsCount}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {!canEditTarget && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-300">
          Read-only view: Organization Admins can only edit standard users inside their own workspace.
        </div>
      )}

      {/* Main Edit Form Grid */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (canEditTarget) saveMutation.mutate();
        }}
        className="grid gap-6 lg:grid-cols-3"
      >
        {/* Left Column — Profile, Password, Role & Limits */}
        <div className="space-y-6 lg:col-span-2">
          {/* Profile & Credentials */}
          <Card className="liquid-glass-card border-0">
            <CardHeader>
              <CardTitle className="text-base inline-flex items-center gap-2">
                <UserIcon className="size-4 text-primary" />
                Account Profile
              </CardTitle>
              <CardDescription>
                Update the user&apos;s display name, email address, or reset their password.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="edit-user-name">Full Name</Label>
                  <Input
                    id="edit-user-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={!canEditTarget}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-user-email">Email Address</Label>
                  <Input
                    id="edit-user-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={!canEditTarget}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-border/60">
                <Label htmlFor="edit-user-password" className="inline-flex items-center gap-1.5">
                  <KeyRound className="size-3.5 text-muted-foreground" />
                  Reset Password (optional)
                </Label>
                <div className="relative max-w-md">
                  <Input
                    id="edit-user-password"
                    type={showPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Leave blank to keep current password"
                    disabled={!canEditTarget}
                    className="pr-10"
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Enter at least 6 characters only if you want to set a new password for this user.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Role, Organization & Plan */}
          <Card className="liquid-glass-card border-0">
            <CardHeader>
              <CardTitle className="text-base inline-flex items-center gap-2">
                <ShieldCheck className="size-4 text-primary" />
                Access, Role &amp; Plan
              </CardTitle>
              <CardDescription>
                Control permissions, organization membership, subscription tier, and account status.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>System Role</Label>
                  <Select
                    value={role}
                    onValueChange={(v) => setRole(v as typeof role)}
                    disabled={!isSuperAdmin || isSelf}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="user">User</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="super_admin">Super Admin</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Subscription Plan</Label>
                  <Select
                    value={plan}
                    onValueChange={(v) => setPlan(v as typeof plan)}
                    disabled={!isSuperAdmin}
                  >
                    <SelectTrigger className="w-full capitalize">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="free">Free</SelectItem>
                      <SelectItem value="pro">Pro</SelectItem>
                      <SelectItem value="premium">Premium</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Account Status</Label>
                  <Select
                    value={status}
                    onValueChange={(v) => setStatus(v as typeof status)}
                    disabled={!canEditTarget || isSelf}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="suspended">Suspended</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Custom Role</Label>
                  <Select
                    value={customRoleId}
                    onValueChange={setCustomRoleId}
                    disabled={!canEditTarget}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Default" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Default (No custom role)</SelectItem>
                      {availableRoles.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {isSuperAdmin && (
                  <div className="space-y-2 sm:col-span-2">
                    <Label className="inline-flex items-center gap-1.5">
                      <Building2 className="size-3.5 text-muted-foreground" />
                      Organization (Tenant)
                    </Label>
                    <Select
                      value={organizationId}
                      onValueChange={(val) => {
                        setOrganizationId(val);
                        setCustomRoleId("none");
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select organization" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No Organization</SelectItem>
                        {(orgsData?.organizations ?? []).map((org) => (
                          <SelectItem key={org.id} value={org.id}>
                            {org.name} ({org.plan})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Platform Permissions */}
          {isSuperAdmin && role !== "super_admin" && (
            <Card className="liquid-glass-card border-0">
              <CardHeader>
                <CardTitle className="text-base inline-flex items-center gap-2">
                  <Layers className="size-4 text-primary" />
                  Allowed Social Platforms
                </CardTitle>
                <CardDescription>
                  Override which platforms this user is allowed to connect and publish to.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ChannelAccessSelector
                  value={allowedChannels}
                  onChange={setAllowedChannels}
                  allLabel="Inherit organization / allow all"
                  allDescription="Turn off to restrict this user to specific platforms only."
                />
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Column — Workspace Quota & List */}
        <div className="space-y-6">
          <Card className="liquid-glass-card border-0">
            <CardHeader>
              <CardTitle className="text-base inline-flex items-center gap-2">
                <FolderKanban className="size-4 text-primary" />
                Workspace Limit
              </CardTitle>
              <CardDescription>
                Maximum private workspaces this user can own.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="edit-max-ws">Max Workspaces</Label>
                <Input
                  id="edit-max-ws"
                  type="number"
                  min={-1}
                  max={1000}
                  value={maxWorkspaces}
                  onChange={(e) => setMaxWorkspaces(e.target.value)}
                  disabled={!canEditTarget}
                  className="font-mono"
                />
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Use <code className="font-mono">-1</code> for unlimited,{" "}
                  <code className="font-mono">0</code> to block creating workspaces, or any positive number.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {[
                  { label: "0", val: "0" },
                  { label: "1", val: "1" },
                  { label: "5", val: "5" },
                  { label: "10", val: "10" },
                  { label: "Unlimited", val: "-1" },
                ].map((preset) => (
                  <Button
                    key={preset.val}
                    type="button"
                    size="sm"
                    variant={maxWorkspaces === preset.val ? "default" : "outline"}
                    className="h-7 text-xs px-2.5"
                    disabled={!canEditTarget}
                    onClick={() => setMaxWorkspaces(preset.val)}
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="liquid-glass-card border-0">
            <CardHeader>
              <CardTitle className="text-base">Owned Workspaces</CardTitle>
              <CardDescription>
                {data.workspaces.length} workspace{data.workspaces.length === 1 ? "" : "s"} created by this user.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.workspaces.length === 0 ? (
                <p className="text-xs text-muted-foreground">No workspaces yet.</p>
              ) : (
                data.workspaces.map((ws) => (
                  <div
                    key={ws.id}
                    className="rounded-xl border border-border/70 bg-background/60 px-3 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium truncate">{ws.name}</span>
                      {ws.isDefault && (
                        <Badge variant="secondary" className="text-[10px] shrink-0">
                          Default
                        </Badge>
                      )}
                    </div>
                    {ws.description ? (
                      <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">
                        {ws.description}
                      </p>
                    ) : null}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Bottom Action Row on Mobile/Desktop */}
        <div className="lg:col-span-3 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2">
          <Button asChild variant="outline">
            <Link href="/admin">Cancel</Link>
          </Button>
          <Button
            type="submit"
            disabled={!canEditTarget || saveMutation.isPending}
            className="gap-1.5"
          >
            {saveMutation.isPending ? (
              <Spinner className="size-4" />
            ) : (
              <Save className="size-4" />
            )}
            Save Changes
          </Button>
        </div>
      </form>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete User Account?</DialogTitle>
            <DialogDescription>
              This will permanently delete{" "}
              <span className="font-medium text-foreground">{targetUser.name}</span>{" "}
              ({targetUser.email}). This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
            >
              {deleteMutation.isPending ? <Spinner className="mr-2 size-4" /> : null}
              Delete User
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
