"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Pencil, Plus, Shield, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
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
import { Switch } from "@/components/ui/switch";

export interface CustomRoleRow {
  id: string;
  organizationId: string;
  organizationName: string | null;
  name: string;
  slug: string;
  description: string;
  permissions: string[];
  allowed_channels: string[] | null;
  memberCount: number;
  createdAt: string;
}

interface PermissionOption {
  key: string;
  label: string;
  description: string;
}

interface ChannelOption {
  type: string;
  name: string;
  color: string;
}

interface OrgOption {
  id: string;
  name: string;
}

export default function RolesTab({
  isSuperAdmin,
  organizations = [],
}: {
  isSuperAdmin: boolean;
  organizations?: OrgOption[];
}) {
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [editing, setEditing] = useState<CustomRoleRow | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [organizationId, setOrganizationId] = useState("");
  const [permissions, setPermissions] = useState<string[]>([
    "ideas:view",
    "ideas:manage",
    "posts:view",
    "posts:create",
  ]);
  const [allowedChannels, setAllowedChannels] = useState<string[] | null>(null);

  const { data, isPending } = useQuery({
    queryKey: ["admin-roles"],
    queryFn: async () => {
      const res = await fetch("/api/admin/roles");
      if (!res.ok) throw new Error("Failed to load roles");
      return res.json() as Promise<{
        roles: CustomRoleRow[];
        permissionOptions: PermissionOption[];
        availableChannels: ChannelOption[];
      }>;
    },
  });

  const permissionOptions = data?.permissionOptions ?? [];
  const availableChannels = data?.availableChannels ?? [];
  const roles = data?.roles ?? [];

  const permLabelMap = new Map(
    permissionOptions.map((p) => [p.key, p.label])
  );

  const openCreate = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setOrganizationId(organizations[0]?.id || "");
    setPermissions(["ideas:view", "ideas:manage", "posts:view", "posts:create"]);
    setAllowedChannels(null);
    setIsOpen(true);
  };

  const openEdit = (role: CustomRoleRow) => {
    setEditing(role);
    setName(role.name);
    setDescription(role.description || "");
    setOrganizationId(role.organizationId);
    setPermissions(role.permissions || []);
    setAllowedChannels(
      Array.isArray(role.allowed_channels) ? role.allowed_channels : null
    );
    setIsOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const url = editing
        ? `/api/admin/roles/${editing.id}`
        : "/api/admin/roles";
      const method = editing ? "PATCH" : "POST";
      const payload: Record<string, unknown> = {
        name: name.trim(),
        description: description.trim(),
        permissions,
        allowed_channels: allowedChannels,
      };
      if (!editing && isSuperAdmin && organizationId) {
        payload.organizationId = organizationId;
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save role");
      return json;
    },
    onSuccess: () => {
      toast.success(editing ? "Role updated" : "Role created");
      setIsOpen(false);
      queryClient.invalidateQueries({ queryKey: ["admin-roles"] });
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/roles/${id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete role");
      return json;
    },
    onSuccess: () => {
      toast.success("Role deleted");
      queryClient.invalidateQueries({ queryKey: ["admin-roles"] });
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const togglePermission = (key: string) => {
    setPermissions((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const toggleChannel = (type: string) => {
    const current = new Set(allowedChannels ?? []);
    if (current.has(type)) {
      current.delete(type);
    } else {
      current.add(type);
    }
    setAllowedChannels(Array.from(current));
  };

  return (
    <>
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Custom Roles</CardTitle>
            <CardDescription>
              Create custom team roles (e.g. Content Writer, Reviewer, Social
              Manager) with specific permissions and allowed platforms.
            </CardDescription>
          </div>
          <Button onClick={openCreate} className="gap-1.5">
            <Plus className="size-4" />
            Create Role
          </Button>
        </CardHeader>
        <CardContent>
          {isPending ? (
            <div className="flex justify-center py-8">
              <Spinner />
            </div>
          ) : roles.length === 0 ? (
            <div className="rounded-lg border border-dashed py-10 text-center space-y-2">
              <Shield className="size-8 mx-auto text-muted-foreground" />
              <p className="text-sm font-medium">No custom roles yet</p>
              <p className="text-xs text-muted-foreground">
                Create a role and assign it to users in the Users tab.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {roles.map((role) => (
                <div
                  key={role.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-lg border p-4"
                >
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm">{role.name}</span>
                      {isSuperAdmin && role.organizationName && (
                        <Badge variant="outline" className="text-[10px]">
                          {role.organizationName}
                        </Badge>
                      )}
                      <Badge variant="secondary" className="text-[10px]">
                        {role.memberCount} user
                        {role.memberCount === 1 ? "" : "s"}
                      </Badge>
                    </div>
                    {role.description && (
                      <p className="text-xs text-muted-foreground">
                        {role.description}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-1.5">
                      {role.permissions.map((perm) => (
                        <Badge
                          key={perm}
                          variant="outline"
                          className="text-[10px] font-normal"
                        >
                          {permLabelMap.get(perm) || perm}
                        </Badge>
                      ))}
                      {role.permissions.length === 0 && (
                        <span className="text-xs text-muted-foreground">
                          No action permissions
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Platforms:{" "}
                      {role.allowed_channels === null
                        ? "All allowed by organization"
                        : role.allowed_channels.length === 0
                        ? "None"
                        : role.allowed_channels.join(", ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => openEdit(role)}
                      aria-label={`Edit ${role.name}`}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => deleteMutation.mutate(role.id)}
                      aria-label={`Delete ${role.name}`}
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editing ? `Edit Role — ${editing.name}` : "Create Custom Role"}
            </DialogTitle>
            <DialogDescription>
              Define what users with this role can do and which platforms they
              can access.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate();
            }}
            className="space-y-4"
          >
            {!editing && isSuperAdmin && organizations.length > 0 && (
              <div className="space-y-2">
                <Label>Organization (Tenant)</Label>
                <Select
                  value={organizationId}
                  onValueChange={setOrganizationId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select organization" />
                  </SelectTrigger>
                  <SelectContent>
                    {organizations.map((org) => (
                      <SelectItem key={org.id} value={org.id}>
                        {org.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="role-name">Role Name</Label>
              <Input
                id="role-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Content Writer, Social Manager"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="role-desc">Description (optional)</Label>
              <Input
                id="role-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short description of responsibilities"
              />
            </div>

            <div className="space-y-2">
              <Label>Permissions</Label>
              <div className="grid gap-2">
                {permissionOptions.map((perm) => {
                  const active = permissions.includes(perm.key);
                  return (
                    <button
                      key={perm.key}
                      type="button"
                      onClick={() => togglePermission(perm.key)}
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-left transition-colors",
                        active
                          ? "border-primary bg-primary/10"
                          : "border-border hover:bg-muted/50"
                      )}
                    >
                      <div>
                        <p className="text-xs font-medium">{perm.label}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {perm.description}
                        </p>
                      </div>
                      {active && (
                        <Check className="size-4 text-primary shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 rounded-lg border p-3 bg-muted/20">
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <Label className="text-sm">
                    Allow all organization platforms
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Turn off to restrict this role to specific platforms only.
                  </p>
                </div>
                <Switch
                  checked={allowedChannels === null}
                  onCheckedChange={(checked) =>
                    setAllowedChannels(
                      checked ? null : availableChannels.map((c) => c.type)
                    )
                  }
                />
              </div>

              {allowedChannels !== null && (
                <div className="grid grid-cols-2 gap-2 pt-2 border-t">
                  {availableChannels.map((ch) => {
                    const selected = allowedChannels.includes(ch.type);
                    return (
                      <button
                        key={ch.type}
                        type="button"
                        onClick={() => toggleChannel(ch.type)}
                        className={cn(
                          "flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-xs transition-colors",
                          selected
                            ? "border-primary bg-primary/10 text-foreground"
                            : "border-border bg-background text-muted-foreground hover:bg-muted/50"
                        )}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className="size-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: ch.color }}
                          />
                          <span className="truncate font-medium">
                            {ch.name}
                          </span>
                        </span>
                        {selected && (
                          <Check className="size-3.5 text-primary shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? (
                  <Spinner className="mr-2 size-4" />
                ) : null}
                {editing ? "Save Role" : "Create Role"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
