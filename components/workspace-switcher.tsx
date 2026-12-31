"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ChevronsUpDown,
  FolderKanban,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

interface WorkspaceItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  isDefault: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

interface WorkspacesResponse {
  activeWorkspaceId: string;
  maxWorkspaces: number;
  count: number;
  canCreate: boolean;
  workspaces: WorkspaceItem[];
}

interface WorkspaceSwitcherProps {
  isCollapsed?: boolean;
}

export default function WorkspaceSwitcher({
  isCollapsed = false,
}: WorkspaceSwitcherProps) {
  const queryClient = useQueryClient();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createDescription, setCreateDescription] = useState("");

  const [editingWs, setEditingWs] = useState<WorkspaceItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");

  const [deletingWs, setDeletingWs] = useState<WorkspaceItem | null>(null);

  const { data, isPending } = useQuery({
    queryKey: ["workspaces"],
    queryFn: async () => {
      const res = await fetch("/api/workspaces");
      if (!res.ok) throw new Error("Failed to load workspaces");
      return res.json() as Promise<WorkspacesResponse>;
    },
  });

  const invalidateWorkspaceData = () => {
    queryClient.invalidateQueries({ queryKey: ["workspaces"] });
    queryClient.invalidateQueries({ queryKey: ["channels"] });
    queryClient.invalidateQueries({ queryKey: ["channels-connected"] });
    queryClient.invalidateQueries({ queryKey: ["ideas"] });
    queryClient.invalidateQueries({
      predicate: (query) => query.queryKey[0] === "posts",
    });
  };

  const switchMutation = useMutation({
    mutationFn: async (workspaceId: string) => {
      const res = await fetch(`/api/workspaces/${workspaceId}/switch`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to switch workspace");
      return json;
    },
    onSuccess: (json) => {
      invalidateWorkspaceData();
      if (json?.activeWorkspace?.name) {
        toast.success(`Switched to ${json.activeWorkspace.name}`);
      }
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: createName.trim(),
          description: createDescription.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to create workspace");

      const createdId = json?.workspace?.id as string | undefined;
      if (createdId) {
        await fetch(`/api/workspaces/${createdId}/switch`, { method: "POST" });
      }
      return json;
    },
    onSuccess: (json) => {
      toast.success(`Created "${json?.workspace?.name || "workspace"}"`);
      setIsCreateOpen(false);
      setCreateName("");
      setCreateDescription("");
      invalidateWorkspaceData();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!editingWs) throw new Error("No workspace selected");
      const res = await fetch(`/api/workspaces/${editingWs.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          description: editDescription.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update workspace");
      return json;
    },
    onSuccess: () => {
      toast.success("Workspace updated");
      setEditingWs(null);
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (workspaceId: string) => {
      const res = await fetch(`/api/workspaces/${workspaceId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete workspace");
      return json;
    },
    onSuccess: () => {
      toast.success("Workspace deleted");
      setDeletingWs(null);
      invalidateWorkspaceData();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const workspaces = data?.workspaces ?? [];
  const activeWorkspace =
    workspaces.find((w) => w.id === data?.activeWorkspaceId) ?? workspaces[0];
  const count = data?.count ?? workspaces.length;
  const maxWorkspaces = data?.maxWorkspaces ?? 1;
  const canCreate = Boolean(data?.canCreate);
  const quotaText = `${count}/${maxWorkspaces === -1 ? "∞" : maxWorkspaces}`;

  if (isPending) {
    return (
      <Skeleton
        className={cn("mt-3 bg-secondary", isCollapsed ? "h-8 w-8" : "h-9 w-full")}
      />
    );
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size={isCollapsed ? "icon" : "sm"}
            className={cn(
              "mt-3 w-full justify-between font-normal border-dashed",
              isCollapsed && "px-0 justify-center"
            )}
            title={
              activeWorkspace
                ? `${activeWorkspace.name} (${quotaText} workspaces)`
                : "Workspaces"
            }
          >
            <span className="flex items-center gap-2 min-w-0">
              <FolderKanban className="size-4 shrink-0 text-primary" />
              {!isCollapsed && (
                <span className="truncate text-xs font-medium">
                  {activeWorkspace?.name || "Default Workspace"}
                </span>
              )}
            </span>
            {!isCollapsed && (
              <span className="flex items-center gap-1 shrink-0">
                <Badge
                  variant="secondary"
                  className="text-[10px] px-1.5 py-0 tabular-nums"
                >
                  {quotaText}
                </Badge>
                <ChevronsUpDown className="size-3.5 text-muted-foreground" />
              </span>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          side={isCollapsed ? "right" : "bottom"}
          className="w-64"
        >
          <DropdownMenuLabel className="flex items-center justify-between text-xs">
            <span>My Workspaces</span>
            <Badge variant="outline" className="text-[10px] tabular-nums">
              {quotaText}
            </Badge>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <div className="max-h-60 overflow-y-auto">
            {workspaces.map((ws) => {
              const isActive = ws.id === activeWorkspace?.id;
              return (
                <DropdownMenuItem
                  key={ws.id}
                  onSelect={() => {
                    if (!isActive && !switchMutation.isPending) {
                      switchMutation.mutate(ws.id);
                    }
                  }}
                  className="flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <Check
                      className={cn(
                        "size-3.5 shrink-0",
                        isActive ? "opacity-100 text-primary" : "opacity-0"
                      )}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">
                        {ws.name}
                      </div>
                      {ws.isDefault ? (
                        <div className="text-[10px] text-muted-foreground">
                          Default
                        </div>
                      ) : ws.description ? (
                        <div className="text-[10px] text-muted-foreground truncate">
                          {ws.description}
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div
                    className="flex items-center gap-0.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      className="p-1 rounded hover:bg-accent text-muted-foreground hover:text-foreground"
                      title="Rename workspace"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setEditingWs(ws);
                        setEditName(ws.name);
                        setEditDescription(ws.description || "");
                      }}
                    >
                      <Pencil className="size-3" />
                    </button>
                    {!ws.isDefault && (
                      <button
                        type="button"
                        className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
                        title="Delete workspace"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setDeletingWs(ws);
                        }}
                      >
                        <Trash2 className="size-3" />
                      </button>
                    )}
                  </div>
                </DropdownMenuItem>
              );
            })}
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            disabled={!canCreate}
            onSelect={() => {
              if (canCreate) setIsCreateOpen(true);
            }}
            className={cn(
              "gap-2 text-xs",
              canCreate ? "cursor-pointer font-medium" : "opacity-60"
            )}
          >
            <Plus className="size-3.5" />
            <span>
              {canCreate
                ? "Create Workspace"
                : `Limit reached (${quotaText})`}
            </span>
          </DropdownMenuItem>
          {!canCreate && (
            <p className="px-2 pb-1.5 pt-0.5 text-[10px] text-muted-foreground">
              Ask your Admin to increase your workspace limit.
            </p>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Create Workspace Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create Personal Workspace</DialogTitle>
            <DialogDescription>
              Keep a separate set of connected channels, ideas, and scheduled
              posts just for yourself ({quotaText} used).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Workspace Name</Label>
              <Input
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
                placeholder="e.g. Client Brand A"
                maxLength={80}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Description (optional)</Label>
              <Textarea
                value={createDescription}
                onChange={(e) => setCreateDescription(e.target.value)}
                placeholder="Short note about this workspace"
                rows={2}
                maxLength={200}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={createMutation.isPending || createName.trim().length < 2}
              onClick={() => createMutation.mutate()}
            >
              {createMutation.isPending ? <Spinner className="mr-2" /> : null}
              Create & Switch
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rename Workspace Dialog */}
      <Dialog
        open={Boolean(editingWs)}
        onOpenChange={(open) => {
          if (!open) setEditingWs(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Workspace</DialogTitle>
            <DialogDescription>
              Update the name or description of this private workspace.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Workspace Name</Label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                maxLength={80}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Description (optional)</Label>
              <Textarea
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                rows={2}
                maxLength={200}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingWs(null)}>
              Cancel
            </Button>
            <Button
              disabled={updateMutation.isPending || editName.trim().length < 2}
              onClick={() => updateMutation.mutate()}
            >
              {updateMutation.isPending ? <Spinner className="mr-2" /> : null}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Workspace Confirmation Dialog */}
      <Dialog
        open={Boolean(deletingWs)}
        onOpenChange={(open) => {
          if (!open) setDeletingWs(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Workspace?</DialogTitle>
            <DialogDescription>
              This will permanently delete{" "}
              <span className="font-medium text-foreground">
                {deletingWs?.name}
              </span>{" "}
              along with its connected channels, ideas, and scheduled posts.
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingWs(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => {
                if (deletingWs) deleteMutation.mutate(deletingWs.id);
              }}
            >
              {deleteMutation.isPending ? <Spinner className="mr-2" /> : null}
              Delete Workspace
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
