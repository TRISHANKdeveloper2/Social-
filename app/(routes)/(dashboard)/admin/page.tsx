"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  CalendarClock,
  CheckCircle2,
  Layers,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { formatRoleLabel } from "@/components/user-menu";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ChannelsSettingsTab from "@/components/admin/channels-settings-tab";
import PlatformSettingsTab from "@/components/admin/platform-settings-tab";
import ChannelAccessSelector, {
  formatAllowedChannelsSummary,
} from "@/components/admin/channel-access-selector";
import RolesTab, { type CustomRoleRow } from "@/components/admin/roles-tab";

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: "super_admin" | "admin" | "user";
  plan: "free" | "pro" | "premium";
  status: "active" | "suspended";
  organizationId: string | null;
  organizationName: string | null;
  organization_allowed_channels?: string[] | null;
  customRoleId?: string | null;
  customRoleName?: string | null;
  maxWorkspaces?: number;
  workspaceCount?: number;
  allowed_channels?: string[] | null;
  createdAt: string;
}

interface AdminOrgRow {
  id: string;
  name: string;
  slug: string;
  plan: "free" | "pro" | "premium";
  status: "active" | "suspended";
  allowed_channels?: string[] | null;
  memberCount: number;
  ownerName: string | null;
  ownerEmail: string | null;
  createdAt: string;
}

export default function AdminPage() {
  const { user, isLoading } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [isCreateUserOpen, setIsCreateUserOpen] = useState(false);
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserRole, setNewUserRole] = useState<"user" | "admin" | "super_admin">("user");
  const [newUserPlan, setNewUserPlan] = useState<"free" | "pro" | "premium">("free");
  const [newUserCustomRoleId, setNewUserCustomRoleId] = useState<string>("none");
  const [newUserMaxWorkspaces, setNewUserMaxWorkspaces] = useState<string>("1");
  const [newUserAllowedChannels, setNewUserAllowedChannels] = useState<string[] | null>(null);

  const [isCreateOrgOpen, setIsCreateOrgOpen] = useState(false);
  const [newOrgName, setNewOrgName] = useState("");
  const [newOrgOwnerEmail, setNewOrgOwnerEmail] = useState("");
  const [newOrgPlan, setNewOrgPlan] = useState<"free" | "pro" | "premium">("free");
  const [newOrgAllowedChannels, setNewOrgAllowedChannels] = useState<string[] | null>(null);

  const [editingAccess, setEditingAccess] = useState<{
    kind: "user" | "org";
    id: string;
    name: string;
  } | null>(null);
  const [editAllowedDraft, setEditAllowedDraft] = useState<string[] | null>(null);

  const [editingWsLimit, setEditingWsLimit] = useState<{
    id: string;
    name: string;
    currentCount: number;
  } | null>(null);
  const [editWsLimitDraft, setEditWsLimitDraft] = useState<string>("1");

  const isSuperAdmin = user?.role === "super_admin";
  const isAdmin = isSuperAdmin || user?.role === "admin";

  const { data: overviewData } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: async () => {
      const res = await fetch("/api/admin/overview");
      if (!res.ok) throw new Error("Failed to load overview");
      return res.json();
    },
    enabled: isAdmin,
  });

  const { data: usersData, isPending: usersLoading } = useQuery({
    queryKey: ["admin-users", search],
    queryFn: async () => {
      const qs = search.trim()
        ? `?search=${encodeURIComponent(search.trim())}`
        : "";
      const res = await fetch(`/api/admin/users${qs}`);
      if (!res.ok) throw new Error("Failed to load users");
      return res.json() as Promise<{ users: AdminUserRow[] }>;
    },
    enabled: isAdmin,
  });

  const { data: orgsData } = useQuery({
    queryKey: ["admin-orgs"],
    queryFn: async () => {
      const res = await fetch("/api/admin/organizations");
      if (!res.ok) throw new Error("Failed to load organizations");
      return res.json() as Promise<{ organizations: AdminOrgRow[] }>;
    },
    enabled: isSuperAdmin,
  });

  const { data: rolesData } = useQuery({
    queryKey: ["admin-roles"],
    queryFn: async () => {
      const res = await fetch("/api/admin/roles");
      if (!res.ok) throw new Error("Failed to load roles");
      return res.json() as Promise<{ roles: CustomRoleRow[] }>;
    },
    enabled: isAdmin,
  });

  const allRoles = rolesData?.roles ?? [];

  const updateUserMutation = useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<
        Pick<
          AdminUserRow,
          | "role"
          | "plan"
          | "status"
          | "customRoleId"
          | "maxWorkspaces"
          | "allowed_channels"
        >
      >;
    }) => {
      const res = await fetch(`/api/admin/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update user");
      return data;
    },
    onSuccess: () => {
      toast.success("User updated");
      setEditingAccess(null);
      setEditingWsLimit(null);
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-roles"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteUserMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/users/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete user");
      return data;
    },
    onSuccess: () => {
      toast.success("User deleted");
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-roles"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createUserMutation = useMutation({
    mutationFn: async () => {
      const parsedLimit = Number.parseInt(newUserMaxWorkspaces, 10);
      const maxWorkspaces = Number.isNaN(parsedLimit)
        ? 1
        : Math.max(-1, Math.min(1000, parsedLimit));
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newUserName,
          email: newUserEmail,
          password: newUserPassword,
          role: newUserRole,
          plan: newUserPlan,
          customRoleId:
            newUserCustomRoleId !== "none" ? newUserCustomRoleId : null,
          maxWorkspaces,
          allowed_channels: isSuperAdmin ? newUserAllowedChannels : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create user");
      return data;
    },
    onSuccess: () => {
      toast.success("User created");
      setIsCreateUserOpen(false);
      setNewUserName("");
      setNewUserEmail("");
      setNewUserPassword("");
      setNewUserRole("user");
      setNewUserPlan("free");
      setNewUserCustomRoleId("none");
      setNewUserMaxWorkspaces("1");
      setNewUserAllowedChannels(null);
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-roles"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createOrgMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newOrgName,
          ownerEmail: newOrgOwnerEmail.trim() || undefined,
          plan: newOrgPlan,
          allowed_channels: newOrgAllowedChannels,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create organization");
      return data;
    },
    onSuccess: () => {
      toast.success("Organization created");
      setIsCreateOrgOpen(false);
      setNewOrgName("");
      setNewOrgOwnerEmail("");
      setNewOrgPlan("free");
      setNewOrgAllowedChannels(null);
      queryClient.invalidateQueries({ queryKey: ["admin-orgs"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateOrgMutation = useMutation({
    mutationFn: async (payload: {
      id: string;
      plan?: "free" | "pro" | "premium";
      status?: "active" | "suspended";
      allowed_channels?: string[] | null;
    }) => {
      const res = await fetch("/api/admin/organizations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update organization");
      return data;
    },
    onSuccess: () => {
      toast.success("Organization updated");
      setEditingAccess(null);
      queryClient.invalidateQueries({ queryKey: ["admin-orgs"] });
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Spinner />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <Card className="max-w-lg mx-auto my-12">
        <CardHeader>
          <CardTitle>Access Denied</CardTitle>
          <CardDescription>
            This panel is restricted to Admin and Super Admin accounts.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const stats = overviewData?.stats;

  return (
    <div className="w-full max-w-6xl mx-auto px-4 py-6 sm:px-6 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-5 sm:size-6 text-primary shrink-0" />
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
              {isSuperAdmin ? "Super Admin Dashboard" : "Admin Dashboard"}
            </h2>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {isSuperAdmin
              ? "Manage all tenants, users, subscription plans, and platform channels."
              : "Manage users and activity inside your organization workspace."}
          </p>
        </div>
        <Badge variant="secondary" className="text-xs px-3 py-1 w-fit">
          {formatRoleLabel(user?.role)}
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 px-4 sm:px-6">
            <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground">Total Users</CardTitle>
            <Users className="size-4 text-muted-foreground shrink-0 hidden sm:block" />
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
            <div className="text-xl sm:text-2xl font-semibold font-mono tabular-nums">{stats?.totalUsers ?? 0}</div>
            <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5">
              {stats?.activeUsers ?? 0} active · {stats?.adminCount ?? 0} admins
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 px-4 sm:px-6">
            <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground">Organizations</CardTitle>
            <Building2 className="size-4 text-muted-foreground shrink-0 hidden sm:block" />
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
            <div className="text-xl sm:text-2xl font-semibold font-mono tabular-nums">
              {stats?.totalOrganizations ?? 0}
            </div>
            <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5">
              {overviewData?.scope === "global" ? "All workspaces" : "Your workspace"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 px-4 sm:px-6">
            <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground">Scheduled Posts</CardTitle>
            <CalendarClock className="size-4 text-muted-foreground shrink-0 hidden sm:block" />
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
            <div className="text-xl sm:text-2xl font-semibold font-mono tabular-nums">{stats?.totalPosts ?? 0}</div>
            <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5">
              {stats?.postsByStatus?.queue ?? 0} queued ·{" "}
              {stats?.postsByStatus?.published ?? 0} published
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 px-4 sm:px-6">
            <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground">Connected Channels</CardTitle>
            <Layers className="size-4 text-muted-foreground shrink-0 hidden sm:block" />
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
            <div className="text-xl sm:text-2xl font-semibold font-mono tabular-nums">
              {stats?.connectedChannels ?? 0}
            </div>
            <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5">
              {stats?.enabledChannelTypes ?? 0} platforms enabled
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="users">
        <div className="overflow-x-auto scrollbar-thin -mx-4 px-4 sm:mx-0 sm:px-0">
          <TabsList className="w-max sm:w-auto">
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="roles">Roles</TabsTrigger>
            {isSuperAdmin && (
              <>
                <TabsTrigger value="organizations">Organizations</TabsTrigger>
                <TabsTrigger value="channels">Channel Platforms</TabsTrigger>
                <TabsTrigger value="settings">Platform Settings</TabsTrigger>
              </>
            )}
          </TabsList>
        </div>

        <TabsContent value="users" className="mt-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Users</CardTitle>
                <CardDescription>
                  Create accounts, assign roles, plans, and manage access.
                </CardDescription>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center w-full sm:w-auto">
                <div className="relative flex-1 sm:flex-none">
                  <Search className="size-4 absolute left-2.5 top-2.5 text-muted-foreground" />
                  <Input
                    placeholder="Search users..."
                    className="pl-8 w-full sm:w-52"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <Button onClick={() => setIsCreateUserOpen(true)} className="gap-1.5 w-full sm:w-auto">
                  <Plus className="size-4" />
                  Add User
                </Button>
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto scrollbar-thin">
              {usersLoading ? (
                <div className="flex justify-center py-8">
                  <Spinner />
                </div>
              ) : (
                <table className="w-full min-w-[780px] text-sm">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="py-2.5 pr-4 font-medium">User</th>
                      <th className="py-2.5 pr-4 font-medium">Organization</th>
                      <th className="py-2.5 pr-4 font-medium">Workspaces</th>
                      <th className="py-2.5 pr-4 font-medium">Role</th>
                      <th className="py-2.5 pr-4 font-medium">Custom Role</th>
                      <th className="py-2.5 pr-4 font-medium">Plan</th>
                      <th className="py-2.5 pr-4 font-medium">Channels</th>
                      <th className="py-2.5 pr-4 font-medium">Status</th>
                      <th className="py-2.5 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(usersData?.users ?? []).map((row) => {
                      const isSelf = row.id === user?.id;
                      const orgRoles = allRoles.filter(
                        (r) =>
                          !row.organizationId ||
                          r.organizationId === row.organizationId
                      );
                      const canEditWsLimit =
                        isSuperAdmin ||
                        (row.role === "user" &&
                          row.organizationId === user?.organizationId);
                      const wsMax =
                        typeof row.maxWorkspaces === "number"
                          ? row.maxWorkspaces
                          : row.role === "super_admin"
                          ? -1
                          : 1;
                      const wsCount = row.workspaceCount ?? 0;
                      const wsLabel = `${wsCount} / ${wsMax === -1 ? "∞" : wsMax}`;
                      const summary =
                        row.role === "super_admin"
                          ? { label: "All (Super Admin)", variant: "outline" as const }
                          : formatAllowedChannelsSummary(
                              row.allowed_channels,
                              row.organization_allowed_channels
                            );
                      return (
                        <tr key={row.id} className="border-b last:border-0">
                          <td className="py-3 pr-4">
                            <div className="font-medium">{row.name}</div>
                            <div className="text-xs text-muted-foreground">
                              {row.email}
                            </div>
                          </td>
                          <td className="py-3 pr-4 text-muted-foreground">
                            {row.organizationName || "—"}
                          </td>
                          <td className="py-3 pr-4">
                            {canEditWsLimit ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingWsLimit({
                                    id: row.id,
                                    name: row.name,
                                    currentCount: wsCount,
                                  });
                                  setEditWsLimitDraft(String(wsMax));
                                }}
                                className="hover:opacity-80 transition-opacity"
                                title="Click to set max personal workspaces"
                              >
                                <Badge
                                  variant={
                                    wsMax === 0
                                      ? "destructive"
                                      : wsMax !== -1 && wsCount >= wsMax
                                      ? "secondary"
                                      : "outline"
                                  }
                                  className="cursor-pointer tabular-nums"
                                >
                                  {wsLabel}
                                </Badge>
                              </button>
                            ) : (
                              <Badge variant="outline" className="tabular-nums">
                                {wsLabel}
                              </Badge>
                            )}
                          </td>
                          <td className="py-3 pr-4">
                            {isSuperAdmin && !isSelf ? (
                              <Select
                                value={row.role}
                                onValueChange={(val) =>
                                  updateUserMutation.mutate({
                                    id: row.id,
                                    payload: {
                                      role: val as AdminUserRow["role"],
                                    },
                                  })
                                }
                              >
                                <SelectTrigger className="w-36 h-8">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="user">User</SelectItem>
                                  <SelectItem value="admin">Admin</SelectItem>
                                  <SelectItem value="super_admin">
                                    Super Admin
                                  </SelectItem>
                                </SelectContent>
                              </Select>
                            ) : (
                              <Badge variant="secondary">
                                {formatRoleLabel(row.role)}
                              </Badge>
                            )}
                          </td>
                          <td className="py-3 pr-4">
                            {row.role === "user" && (isSuperAdmin || row.organizationId === user?.organizationId) ? (
                              <Select
                                value={row.customRoleId || "none"}
                                onValueChange={(val) =>
                                  updateUserMutation.mutate({
                                    id: row.id,
                                    payload: {
                                      customRoleId: val === "none" ? null : val,
                                    },
                                  })
                                }
                              >
                                <SelectTrigger className="w-36 h-8">
                                  <SelectValue placeholder="Default" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="none">Default</SelectItem>
                                  {orgRoles.map((r) => (
                                    <SelectItem key={r.id} value={r.id}>
                                      {r.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="py-3 pr-4">
                            {isSuperAdmin ? (
                              <Select
                                value={row.plan}
                                onValueChange={(val) =>
                                  updateUserMutation.mutate({
                                    id: row.id,
                                    payload: {
                                      plan: val as AdminUserRow["plan"],
                                    },
                                  })
                                }
                              >
                                <SelectTrigger className="w-28 h-8 capitalize">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="free">Free</SelectItem>
                                  <SelectItem value="pro">Pro</SelectItem>
                                  <SelectItem value="premium">Premium</SelectItem>
                                </SelectContent>
                              </Select>
                            ) : (
                              <Badge variant="outline" className="capitalize">
                                {row.plan}
                              </Badge>
                            )}
                          </td>
                          <td className="py-3 pr-4">
                            {isSuperAdmin && row.role !== "super_admin" ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingAccess({
                                    kind: "user",
                                    id: row.id,
                                    name: row.name,
                                  });
                                  setEditAllowedDraft(
                                    Array.isArray(row.allowed_channels)
                                      ? row.allowed_channels
                                      : null
                                  );
                                }}
                                className="hover:opacity-80 transition-opacity"
                                title="Click to choose allowed platforms"
                              >
                                <Badge variant={summary.variant} className="cursor-pointer">
                                  {summary.label}
                                </Badge>
                              </button>
                            ) : (
                              <Badge variant={summary.variant}>{summary.label}</Badge>
                            )}
                          </td>
                          <td className="py-3 pr-4">
                            <Button
                              size="sm"
                              variant={
                                row.status === "active" ? "outline" : "destructive"
                              }
                              disabled={isSelf}
                              onClick={() =>
                                updateUserMutation.mutate({
                                  id: row.id,
                                  payload: {
                                    status:
                                      row.status === "active"
                                        ? "suspended"
                                        : "active",
                                  },
                                })
                              }
                            >
                              {row.status === "active" ? (
                                <>
                                  <CheckCircle2 className="size-3.5 mr-1 text-emerald-600" />
                                  Active
                                </>
                              ) : (
                                "Suspended"
                              )}
                            </Button>
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              <Button
                                asChild
                                size="icon"
                                variant="ghost"
                                aria-label={`Edit ${row.email}`}
                                title="Edit user"
                              >
                                <Link href={`/admin/users/${row.id}`}>
                                  <Pencil className="size-4 text-muted-foreground hover:text-foreground" />
                                </Link>
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                disabled={isSelf}
                                onClick={() => deleteUserMutation.mutate(row.id)}
                                aria-label={`Delete ${row.email}`}
                                title="Delete user"
                              >
                                <Trash2 className="size-4 text-destructive" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {(usersData?.users ?? []).length === 0 && (
                      <tr>
                        <td
                          colSpan={9}
                          className="py-8 text-center text-muted-foreground"
                        >
                          No users found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="roles" className="mt-4">
          <RolesTab
            isSuperAdmin={isSuperAdmin}
            organizations={(orgsData?.organizations ?? []).map((o) => ({
              id: o.id,
              name: o.name,
            }))}
          />
        </TabsContent>

        {isSuperAdmin && (
          <TabsContent value="organizations" className="mt-4">
            <Card>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Organizations (Tenants)</CardTitle>
                  <CardDescription>
                    Manage customer workspaces, subscription plans, and access.
                  </CardDescription>
                </div>
                <Button onClick={() => setIsCreateOrgOpen(true)} className="gap-1.5 w-full sm:w-auto">
                  <Plus className="size-4" />
                  New Organization
                </Button>
              </CardHeader>
              <CardContent className="overflow-x-auto scrollbar-thin">
                <table className="w-full min-w-[680px] text-sm">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="py-2.5 pr-4 font-medium">Workspace</th>
                      <th className="py-2.5 pr-4 font-medium">Owner</th>
                      <th className="py-2.5 pr-4 font-medium">Members</th>
                      <th className="py-2.5 pr-4 font-medium">Plan</th>
                      <th className="py-2.5 pr-4 font-medium">Channels</th>
                      <th className="py-2.5 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(orgsData?.organizations ?? []).map((org) => {
                      const summary = formatAllowedChannelsSummary(
                        org.allowed_channels
                      );
                      return (
                        <tr key={org.id} className="border-b last:border-0">
                          <td className="py-3 pr-4">
                            <div className="font-medium">{org.name}</div>
                            <div className="text-xs text-muted-foreground">
                              {org.slug}
                            </div>
                          </td>
                          <td className="py-3 pr-4">
                            <div>{org.ownerName || "—"}</div>
                            <div className="text-xs text-muted-foreground">
                              {org.ownerEmail || ""}
                            </div>
                          </td>
                          <td className="py-3 pr-4">{org.memberCount}</td>
                          <td className="py-3 pr-4">
                            <Select
                              value={org.plan}
                              onValueChange={(val) =>
                                updateOrgMutation.mutate({
                                  id: org.id,
                                  plan: val as AdminOrgRow["plan"],
                                })
                              }
                            >
                              <SelectTrigger className="w-28 h-8 capitalize">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="free">Free</SelectItem>
                                <SelectItem value="pro">Pro</SelectItem>
                                <SelectItem value="premium">Premium</SelectItem>
                              </SelectContent>
                            </Select>
                          </td>
                          <td className="py-3 pr-4">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAccess({
                                  kind: "org",
                                  id: org.id,
                                  name: org.name,
                                });
                                setEditAllowedDraft(
                                  Array.isArray(org.allowed_channels)
                                    ? org.allowed_channels
                                    : null
                                );
                              }}
                              className="hover:opacity-80 transition-opacity"
                              title="Click to choose allowed platforms for this workspace"
                            >
                              <Badge variant={summary.variant} className="cursor-pointer">
                                {summary.label}
                              </Badge>
                            </button>
                          </td>
                          <td className="py-3">
                            <Button
                              size="sm"
                              variant={
                                org.status === "active" ? "outline" : "destructive"
                              }
                              onClick={() =>
                                updateOrgMutation.mutate({
                                  id: org.id,
                                  status:
                                    org.status === "active"
                                      ? "suspended"
                                      : "active",
                                })
                              }
                            >
                              {org.status === "active" ? "Active" : "Suspended"}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {isSuperAdmin && (
          <>
            <TabsContent value="channels" className="mt-4">
              <ChannelsSettingsTab />
            </TabsContent>
            <TabsContent value="settings" className="mt-4">
              <PlatformSettingsTab />
            </TabsContent>
          </>
        )}
      </Tabs>

      {/* Create User Dialog */}
      <Dialog open={isCreateUserOpen} onOpenChange={setIsCreateUserOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add New User</DialogTitle>
            <DialogDescription>
              Create a new account directly from the admin panel.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                placeholder="Full name"
              />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input
                type="email"
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
                placeholder="user@example.com"
              />
            </div>
            <div className="space-y-2">
              <Label>Password</Label>
              <Input
                type="password"
                value={newUserPassword}
                onChange={(e) => setNewUserPassword(e.target.value)}
                placeholder="Minimum 6 characters"
              />
            </div>
            {isSuperAdmin && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Role</Label>
                  <Select
                    value={newUserRole}
                    onValueChange={(v) =>
                      setNewUserRole(v as "user" | "admin" | "super_admin")
                    }
                  >
                    <SelectTrigger>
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
                  <Label>Plan</Label>
                  <Select
                    value={newUserPlan}
                    onValueChange={(v) =>
                      setNewUserPlan(v as "free" | "pro" | "premium")
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="free">Free</SelectItem>
                      <SelectItem value="pro">Pro</SelectItem>
                      <SelectItem value="premium">Premium</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
            {allRoles.length > 0 && (
              <div className="space-y-2">
                <Label>Custom Role (optional)</Label>
                <Select
                  value={newUserCustomRoleId}
                  onValueChange={setNewUserCustomRoleId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Default user permissions" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Default (Full workspace)</SelectItem>
                    {allRoles.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.name}
                        {isSuperAdmin && r.organizationName
                          ? ` (${r.organizationName})`
                          : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-2">
              <Label>Max Personal Workspaces</Label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: "0", value: "0" },
                  { label: "1", value: "1" },
                  { label: "2", value: "2" },
                  { label: "3", value: "3" },
                  { label: "5", value: "5" },
                  { label: "10", value: "10" },
                  { label: "Unlimited", value: "-1" },
                ].map((preset) => (
                  <Button
                    key={preset.value}
                    type="button"
                    size="sm"
                    variant={
                      newUserMaxWorkspaces === preset.value
                        ? "default"
                        : "outline"
                    }
                    className="h-7 px-2.5 text-xs"
                    onClick={() => setNewUserMaxWorkspaces(preset.value)}
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>
              <Input
                type="number"
                min={-1}
                max={1000}
                value={newUserMaxWorkspaces}
                onChange={(e) => setNewUserMaxWorkspaces(e.target.value)}
                placeholder="1 (-1 for unlimited)"
              />
              <p className="text-xs text-muted-foreground">
                Total private workspaces this user can have (including Default).
                Use <code>-1</code> for unlimited, or <code>0</code>/<code>1</code> to prevent creating extra workspaces.
              </p>
            </div>
            {isSuperAdmin && (
              <div className="space-y-2">
                <Label>Allowed Platforms</Label>
                <ChannelAccessSelector
                  value={newUserAllowedChannels}
                  onChange={setNewUserAllowedChannels}
                  allLabel="Allow all enabled platforms"
                  allDescription="Turn off to let this user use only selected platforms (e.g. LinkedIn, YouTube)."
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsCreateUserOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={() => createUserMutation.mutate()}
              disabled={createUserMutation.isPending}
            >
              {createUserMutation.isPending ? <Spinner className="mr-2" /> : null}
              Create User
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Organization Dialog */}
      <Dialog open={isCreateOrgOpen} onOpenChange={setIsCreateOrgOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New Organization</DialogTitle>
            <DialogDescription>
              Create a new SaaS tenant workspace and pick which platforms it can use.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Workspace Name</Label>
              <Input
                value={newOrgName}
                onChange={(e) => setNewOrgName(e.target.value)}
                placeholder="Acme Agency"
              />
            </div>
            <div className="space-y-2">
              <Label>Owner Email (optional)</Label>
              <Input
                type="email"
                value={newOrgOwnerEmail}
                onChange={(e) => setNewOrgOwnerEmail(e.target.value)}
                placeholder="owner@example.com"
              />
            </div>
            <div className="space-y-2">
              <Label>Plan</Label>
              <Select
                value={newOrgPlan}
                onValueChange={(v) =>
                  setNewOrgPlan(v as "free" | "pro" | "premium")
                }
              >
                <SelectTrigger>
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
              <Label>Allowed Platforms</Label>
              <ChannelAccessSelector
                value={newOrgAllowedChannels}
                onChange={setNewOrgAllowedChannels}
                allLabel="Allow all enabled platforms"
                allDescription="Members inside this organization will only see and connect selected platforms."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOrgOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => createOrgMutation.mutate()}
              disabled={createOrgMutation.isPending}
            >
              {createOrgMutation.isPending ? <Spinner className="mr-2" /> : null}
              Create Organization
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Allowed Platforms Dialog */}
      <Dialog
        open={Boolean(editingAccess)}
        onOpenChange={(open) => {
          if (!open) setEditingAccess(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Allowed Platforms — {editingAccess?.name}
            </DialogTitle>
            <DialogDescription>
              {editingAccess?.kind === "org"
                ? "Choose which social platforms this organization workspace can use."
                : "Set custom platforms for this user. Turn switch ON to inherit organization permissions (or allow all)."}
            </DialogDescription>
          </DialogHeader>
          <ChannelAccessSelector
            value={editAllowedDraft}
            onChange={setEditAllowedDraft}
            allLabel={
              editingAccess?.kind === "org"
                ? "Allow all enabled platforms"
                : "Inherit from organization / allow all"
            }
            allDescription={
              editingAccess?.kind === "org"
                ? "Turn off to pick exact platforms for this organization."
                : "Turn off to override and pick exact platforms for this user."
            }
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingAccess(null)}>
              Cancel
            </Button>
            <Button
              disabled={
                updateUserMutation.isPending || updateOrgMutation.isPending
              }
              onClick={() => {
                if (!editingAccess) return;
                if (editingAccess.kind === "org") {
                  updateOrgMutation.mutate({
                    id: editingAccess.id,
                    allowed_channels: editAllowedDraft,
                  });
                } else {
                  updateUserMutation.mutate({
                    id: editingAccess.id,
                    payload: { allowed_channels: editAllowedDraft },
                  });
                }
              }}
            >
              {updateUserMutation.isPending || updateOrgMutation.isPending ? (
                <Spinner className="mr-2" />
              ) : null}
              Save Platforms
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Workspace Limit Dialog */}
      <Dialog
        open={Boolean(editingWsLimit)}
        onOpenChange={(open) => {
          if (!open) setEditingWsLimit(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              Workspace Limit — {editingWsLimit?.name}
            </DialogTitle>
            <DialogDescription>
              Currently using {editingWsLimit?.currentCount ?? 0} personal{" "}
              {(editingWsLimit?.currentCount ?? 0) === 1
                ? "workspace"
                : "workspaces"}
              . Set how many total private workspaces this user can own
              (including Default).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: "0 (Blocked)", value: "0" },
                { label: "1 (Default only)", value: "1" },
                { label: "2", value: "2" },
                { label: "3", value: "3" },
                { label: "5", value: "5" },
                { label: "10", value: "10" },
                { label: "20", value: "20" },
                { label: "Unlimited", value: "-1" },
              ].map((preset) => (
                <Button
                  key={preset.value}
                  type="button"
                  size="sm"
                  variant={
                    editWsLimitDraft === preset.value ? "default" : "outline"
                  }
                  className="h-7 px-2.5 text-xs"
                  onClick={() => setEditWsLimitDraft(preset.value)}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
            <div className="space-y-1.5">
              <Label>Custom Limit (-1 = Unlimited)</Label>
              <Input
                type="number"
                min={-1}
                max={1000}
                value={editWsLimitDraft}
                onChange={(e) => setEditWsLimitDraft(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingWsLimit(null)}>
              Cancel
            </Button>
            <Button
              disabled={updateUserMutation.isPending}
              onClick={() => {
                if (!editingWsLimit) return;
                const parsed = Number.parseInt(editWsLimitDraft, 10);
                if (Number.isNaN(parsed) || parsed < -1 || parsed > 1000) {
                  toast.error("Enter a valid limit between -1 and 1000");
                  return;
                }
                updateUserMutation.mutate({
                  id: editingWsLimit.id,
                  payload: { maxWorkspaces: parsed },
                });
              }}
            >
              {updateUserMutation.isPending ? (
                <Spinner className="mr-2" />
              ) : null}
              Save Limit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
