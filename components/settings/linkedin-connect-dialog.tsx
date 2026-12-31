"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Check, Info, User } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

export type LinkedInAccountMode = "personal" | "organization";

interface LinkedInConnectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isLoading?: boolean;
  onConfirm: (mode: LinkedInAccountMode) => void;
}

export function LinkedInConnectDialog({
  open,
  onOpenChange,
  isLoading = false,
  onConfirm,
}: LinkedInConnectDialogProps) {
  const [mode, setMode] = useState<LinkedInAccountMode>("personal");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-1rem)] max-w-md liquid-glass-strong">
        <DialogHeader>
          <DialogTitle>Connect LinkedIn</DialogTitle>
          <DialogDescription>
            Choose whether you want to publish to your Personal Profile or a Company Page you manage.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-1">
          <button
            type="button"
            onClick={() => setMode("personal")}
            className={cn(
              "w-full flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer",
              mode === "personal"
                ? "border-primary bg-primary/[0.06] ring-1 ring-primary/30"
                : "border-border hover:border-foreground/25 bg-card/50"
            )}
          >
            <div
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-lg",
                mode === "personal"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              )}
            >
              <User className="size-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">Personal Profile</span>
                {mode === "personal" && <Check className="size-4 text-primary shrink-0" />}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                Publish posts directly to your own LinkedIn member feed.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMode("organization")}
            className={cn(
              "w-full flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer",
              mode === "organization"
                ? "border-primary bg-primary/[0.06] ring-1 ring-primary/30"
                : "border-border hover:border-foreground/25 bg-card/50"
            )}
          >
            <div
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-lg",
                mode === "organization"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              )}
            >
              <Building2 className="size-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">Company Page</span>
                {mode === "organization" && <Check className="size-4 text-primary shrink-0" />}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                Sign in with your Admin LinkedIn account, then pick which Company Page to connect.
              </p>
              <p className="mt-1.5 text-[10px] text-amber-700 dark:text-amber-400">
                Requires Community Management API enabled on your LinkedIn Developer App.
              </p>
            </div>
          </button>

          <div className="flex items-start gap-2 rounded-lg border border-border/70 bg-muted/40 p-2.5 text-[11px] text-muted-foreground leading-relaxed">
            <Info className="size-3.5 shrink-0 mt-0.5 text-primary" />
            <span>
              Signed up with Google? Open{" "}
              <a
                href="https://www.linkedin.com"
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-2 text-foreground font-medium"
              >
                linkedin.com
              </a>{" "}
              in this browser first and log in with Google — you won&apos;t need a password.
            </span>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={isLoading}
            onClick={() => onConfirm(mode)}
          >
            {isLoading ? <Spinner className="mr-2 size-4" /> : null}
            Continue to LinkedIn
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface PendingLinkedInResponse {
  pendingId: string;
  channelType: string;
  personalAccount: {
    providerAccountId: string | null;
    handle: string | null;
    name: string | null;
    profileImage: string | null;
  };
  organizations: {
    id: string;
    name: string;
    vanityName: string | null;
    logoUrl: string | null;
    profileUrl: string | null;
  }[];
}

interface LinkedInSelectPageDialogProps {
  pendingId: string | null;
  onClose: () => void;
}

export function LinkedInSelectPageDialog({
  pendingId,
  onClose,
}: LinkedInSelectPageDialogProps) {
  const queryClient = useQueryClient();
  const [selectedType, setSelectedType] = useState<"organization" | "personal">("organization");
  const [selectedOrgId, setSelectedOrgId] = useState<string>("");

  const { data, isPending, isError, error } = useQuery<PendingLinkedInResponse>({
    queryKey: ["linkedin-pending", pendingId],
    enabled: Boolean(pendingId),
    queryFn: async () => {
      const res = await fetch(
        `/api/channel/linkedin/pending?pendingId=${encodeURIComponent(pendingId!)}`
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load LinkedIn pages");
      return json;
    },
  });

  const effectiveOrgId = selectedOrgId || data?.organizations?.[0]?.id || "";

  const finalizeMutation = useMutation({
    mutationFn: async () => {
      if (!pendingId) throw new Error("Missing selection session");
      const res = await fetch("/api/channel/linkedin/pending", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pendingId,
          accountType: selectedType,
          organizationId: selectedType === "organization" ? effectiveOrgId : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to connect selected account");
      return json;
    },
    onSuccess: (json) => {
      toast.success(
        json.accountType === "organization"
          ? `Connected Company Page: ${json.accountName}`
          : `Connected Personal Profile: ${json.handle || json.accountName}`
      );
      queryClient.invalidateQueries({ queryKey: ["channels"] });
      queryClient.invalidateQueries({ queryKey: ["channels-connected"] });
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open={Boolean(pendingId)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[calc(100vw-1rem)] max-w-md liquid-glass-strong">
        <DialogHeader>
          <DialogTitle>Select LinkedIn Account</DialogTitle>
          <DialogDescription>
            Pick the Company Page or Personal Profile you want to connect to this workspace.
          </DialogDescription>
        </DialogHeader>

        {isPending ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : isError ? (
          <p className="text-sm text-destructive py-4">
            {(error as Error)?.message || "Could not load LinkedIn pages."}
          </p>
        ) : (
          <div className="space-y-2.5 max-h-[55vh] overflow-y-auto scrollbar-thin pr-1">
            {data?.organizations.map((org) => {
              const active =
                selectedType === "organization" && effectiveOrgId === org.id;
              return (
                <button
                  key={org.id}
                  type="button"
                  onClick={() => {
                    setSelectedType("organization");
                    setSelectedOrgId(org.id);
                  }}
                  className={cn(
                    "w-full flex items-center gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer",
                    active
                      ? "border-primary bg-primary/[0.06] ring-1 ring-primary/30"
                      : "border-border hover:border-foreground/25 bg-card/50"
                  )}
                >
                  {org.logoUrl ? (
                    <img
                      src={org.logoUrl}
                      alt={org.name}
                      className="size-10 rounded-lg object-cover border shrink-0"
                    />
                  ) : (
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Building2 className="size-5" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium truncate">{org.name}</span>
                      <Badge variant="secondary" className="text-[10px] shrink-0">
                        Company
                      </Badge>
                    </div>
                    {org.vanityName ? (
                      <p className="text-xs text-muted-foreground truncate">
                        linkedin.com/company/{org.vanityName}
                      </p>
                    ) : null}
                  </div>
                  {active && <Check className="size-4 text-primary shrink-0" />}
                </button>
              );
            })}

            {data?.personalAccount ? (
              <button
                type="button"
                onClick={() => setSelectedType("personal")}
                className={cn(
                  "w-full flex items-center gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer",
                  selectedType === "personal"
                    ? "border-primary bg-primary/[0.06] ring-1 ring-primary/30"
                    : "border-border hover:border-foreground/25 bg-card/50"
                )}
              >
                {data.personalAccount.profileImage ? (
                  <img
                    src={data.personalAccount.profileImage}
                    alt={data.personalAccount.name || "Personal"}
                    className="size-10 rounded-full object-cover border shrink-0"
                  />
                ) : (
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <User className="size-5" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium truncate">
                      {data.personalAccount.name || data.personalAccount.handle || "Personal Profile"}
                    </span>
                    <Badge variant="outline" className="text-[10px] shrink-0">
                      Personal
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground truncate">
                    Post on your own LinkedIn feed
                  </p>
                </div>
                {selectedType === "personal" && (
                  <Check className="size-4 text-primary shrink-0" />
                )}
              </button>
            ) : null}
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={
              isPending ||
              isError ||
              finalizeMutation.isPending ||
              (selectedType === "organization" && !effectiveOrgId)
            }
            onClick={() => finalizeMutation.mutate()}
          >
            {finalizeMutation.isPending ? <Spinner className="mr-2 size-4" /> : null}
            Connect Selected
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
