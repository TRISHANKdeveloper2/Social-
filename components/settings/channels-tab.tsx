"use client";

import { Suspense, useState, useEffect } from "react";
import { toast } from "sonner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeftRight,
  Copy,
  ExternalLink,
  X,
} from "lucide-react";
import { HugeiconsIcon } from "@hugeicons/react";
import { PlusSignIcon } from "@hugeicons/core-free-icons";
import { ChannelTypeEnum, getChannelIcon } from "@/constants/channels";
import { ChannelType } from "@/types/channel.type";
import {
  LinkedInConnectDialog,
  LinkedInSelectPageDialog,
  type LinkedInAccountMode,
} from "./linkedin-connect-dialog";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Skeleton } from "../ui/skeleton";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Spinner } from "../ui/spinner";

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function ChannelsLoadingSkeleton() {
  return (
    <Card className="liquid-glass-card border-0 rounded-2xl">
      <CardHeader className="space-y-2">
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </CardHeader>
      <CardContent className="space-y-3">
        {Array.from({ length: 5 }).map((_, index) => (
          <div
            key={index}
            className="flex items-center justify-between rounded-xl border border-border/70 bg-background/60 p-4"
          >
            <div className="flex items-center gap-3">
              <Skeleton className="size-9 rounded-lg" />
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-36" />
              </div>
            </div>
            <Skeleton className="h-8 w-20 rounded-md" />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function ChannelTabContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const [isBlueskyOpen, setIsBlueskyOpen] = useState(false);
  const [blueskyHandle, setBlueskyHandle] = useState("");
  const [blueskyPassword, setBlueskyPassword] = useState("");
  const [linkedInChannelId, setLinkedInChannelId] = useState<string | null>(null);
  const [dismissedErrorKey, setDismissedErrorKey] = useState<string | null>(null);

  const selectAccountPendingId = searchParams.get("selectAccount");
  const rawErrorParam = searchParams.get("error");
  const channelTypeParam = searchParams.get("channelType") || "";
  const errorKey = rawErrorParam ? `${channelTypeParam}:${rawErrorParam}` : null;
  const cleanBannerMessage = rawErrorParam ? decodeHtmlEntities(rawErrorParam) : "";
  const connectionBanner =
    rawErrorParam && errorKey !== dismissedErrorKey
      ? {
          channelType: channelTypeParam,
          message: cleanBannerMessage,
          isLinkedInOrgScope:
            channelTypeParam === "LINKEDIN" &&
            /w_organization_social|r_organization_social|rw_organization_admin|Community Management/i.test(
              cleanBannerMessage
            ),
        }
      : null;

  const { data: channelsData, isPending } = useQuery({
    queryKey: ["channels"],
    queryFn: async () => {
      const res = await fetch("/api/channel");
      const data = await res.json();
      return data;
    },
  });

  const channels = (channelsData?.channels || []) as ChannelType[];
  const callbackUrl = channelsData?.callbackUrl as string | undefined;

  useEffect(() => {
    const connected = searchParams.get("connected");
    const rawError = searchParams.get("error");
    const channelType = searchParams.get("channelType") || "";
    const isDemo = searchParams.get("demo") === "true";

    if (!connected && !rawError) return;
    queryClient.invalidateQueries({ queryKey: ["channels"] });

    if (connected === "true") {
      toast.success(
        isDemo
          ? `Connected to ${channelType} (Demo mode)`
          : `Successfully connected to ${channelType}`
      );
    } else if (rawError) {
      const cleanError = decodeHtmlEntities(rawError);
      toast.error(
        channelType
          ? `Failed to connect ${channelType}: ${cleanError}`
          : `Connection failed: ${cleanError}`
      );
    }
  }, [queryClient, searchParams]);

  const shouldOpenBluesky =
    searchParams.get("connect") === ChannelTypeEnum.BLUESKY || isBlueskyOpen;

  const connectMutation = useMutation({
    mutationFn: async ({
      channelTypeId,
      accountMode,
    }: {
      channelTypeId: string;
      accountMode?: LinkedInAccountMode;
    }) => {
      const res = await fetch("/api/channel/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelTypeId, accountMode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to start connection");
      return data;
    },
    onSuccess: (data) => {
      setLinkedInChannelId(null);
      if (data.authMethod === "app_password") {
        setIsBlueskyOpen(true);
        return;
      }
      window.location.href = data.url;
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to start connection");
    },
  });

  const blueskyMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/channel/connect/bluesky", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: blueskyHandle.trim(),
          appPassword: blueskyPassword.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to connect Bluesky");
      return data;
    },
    onSuccess: (data) => {
      toast.success(`Connected real Bluesky account: @${data.handle}`);
      setIsBlueskyOpen(false);
      setBlueskyHandle("");
      setBlueskyPassword("");
      queryClient.invalidateQueries({ queryKey: ["channels"] });
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to connect Bluesky");
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: async (userChannelId: string) => {
      const res = await fetch("/api/channel/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userChannelId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to disconnect");
      return data;
    },
    onSuccess: () => {
      toast.success("Channel disconnected successfully");
      queryClient.invalidateQueries({ queryKey: ["channels"] });
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to disconnect channel");
    },
  });

  const handleConnect = (channel: ChannelType) => {
    if (!channel.id) return;
    if (channel.type === ChannelTypeEnum.BLUESKY) {
      setIsBlueskyOpen(true);
      return;
    }
    if (channel.type === ChannelTypeEnum.LINKEDIN) {
      setLinkedInChannelId(channel.id);
      return;
    }
    if (connectMutation.isPending) return;
    connectMutation.mutate({ channelTypeId: channel.id });
  };

  const handleDisconnect = (userChannelId: string) => {
    if (!userChannelId || disconnectMutation.isPending) return;
    disconnectMutation.mutate(userChannelId);
  };

  const copyCallbackUrl = async () => {
    if (!callbackUrl) return;
    try {
      await navigator.clipboard.writeText(callbackUrl);
      toast.success("Callback URL copied");
    } catch {
      toast.error("Could not copy URL");
    }
  };

  return (
    <>
      <Card className="liquid-glass-card border-0 rounded-2xl">
        <CardHeader className="space-y-4">
          <div>
            <CardTitle>Connected Channels</CardTitle>
            <CardDescription className="mt-1">
              Connect your social media accounts to schedule and publish posts directly.
            </CardDescription>
          </div>

          {/* Helpful Decoded Error Banner */}
          {connectionBanner && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-50/90 dark:bg-amber-950/30 p-4 text-xs space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1 min-w-0">
                    <p className="font-semibold text-amber-900 dark:text-amber-200">
                      Could not connect {connectionBanner.channelType || "channel"}
                    </p>
                    <p className="text-amber-800/90 dark:text-amber-300/90 leading-relaxed break-words">
                      {connectionBanner.message}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDismissedErrorKey(errorKey)}
                  aria-label="Dismiss alert"
                  className="text-amber-700 hover:text-amber-950 dark:text-amber-400 shrink-0"
                >
                  <X className="size-4" />
                </button>
              </div>
              {connectionBanner.isLinkedInOrgScope && (
                <div className="pl-6 space-y-1.5 text-amber-900/90 dark:text-amber-200/90">
                  <p>
                    To connect a <strong>LinkedIn Company Page</strong>, your LinkedIn Developer App must have the{" "}
                    <strong>Community Management API</strong> product approved (which grants{" "}
                    <code className="font-mono text-[11px]">w_organization_social</code> and{" "}
                    <code className="font-mono text-[11px]">rw_organization_admin</code>).
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <a
                      href="https://www.linkedin.com/developers/apps"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium underline underline-offset-2"
                    >
                      Open LinkedIn Developer Portal
                      <ExternalLink className="size-3" />
                    </a>
                    <span className="text-muted-foreground">
                      or choose <strong>Personal Profile</strong> to connect immediately.
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {callbackUrl && (
            <div className="rounded-xl border border-border/70 bg-background/60 p-3.5 text-xs space-y-2">
              <p className="font-medium text-foreground">
                OAuth Redirect / Callback URL
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <code className="flex-1 min-w-0 truncate rounded-lg bg-muted/70 px-3 py-2 border border-border/60 font-mono text-[11px]">
                  {callbackUrl}
                </code>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={copyCallbackUrl}
                  className="h-9 gap-1.5 shrink-0 w-full sm:w-auto"
                >
                  <Copy className="size-3.5" />
                  Copy URL
                </Button>
              </div>
            </div>
          )}
        </CardHeader>

        <CardContent>
          <div className="space-y-2.5">
            {isPending
              ? Array.from({ length: 5 }).map((_, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between rounded-xl border border-border/70 bg-background/60 p-4"
                  >
                    <div className="flex items-center gap-3">
                      <Skeleton className="size-9 rounded-lg" />
                      <div className="space-y-1.5">
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-3 w-36" />
                      </div>
                    </div>
                    <Skeleton className="h-8 w-20 rounded-md" />
                  </div>
                ))
              : channels?.map((channel) => {
                  const icon = getChannelIcon(channel.type);
                  const isBluesky = channel.type === ChannelTypeEnum.BLUESKY;
                  const isLinkedIn = channel.type === ChannelTypeEnum.LINKEDIN;
                  const needsKeys =
                    !channel.connected &&
                    !isBluesky &&
                    channel.oauth_configured === false;
                  return (
                    <div
                      key={channel.id}
                      className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-border/75 bg-background/70 hover:bg-background/95 p-4 transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span className="relative shrink-0">
                          {icon ? (
                            <HugeiconsIcon
                              icon={icon}
                              color="currentColor"
                              className="text-white! size-9! p-2 rounded-lg shadow-xs"
                              style={{ background: channel.color }}
                            />
                          ) : null}

                          <span
                            className={cn(
                              "absolute -right-1 -bottom-1 flex size-3.5 items-center justify-center rounded-full bg-background ring-1 ring-border"
                            )}
                          >
                            {channel.connected ? (
                              <span className="size-2 bg-emerald-500 rounded-full" />
                            ) : (
                              <HugeiconsIcon
                                icon={PlusSignIcon}
                                className="size-2!"
                              />
                            )}
                          </span>
                        </span>

                        <div className="flex flex-col min-w-0 gap-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-sm text-foreground">
                              {channel.name}
                            </span>
                            {channel.connected && channel.is_demo && (
                              <Badge variant="outline" className="text-[10px] py-0 px-1.5">
                                Demo
                              </Badge>
                            )}
                            {channel.connected && !channel.is_demo && (
                              <Badge
                                variant="secondary"
                                className="text-[10px] py-0 px-1.5 text-emerald-700 dark:text-emerald-400"
                              >
                                Connected
                              </Badge>
                            )}
                            {channel.connected && isLinkedIn && (
                              <Badge variant="outline" className="text-[10px] py-0 px-1.5">
                                {channel.account_type === "organization"
                                  ? "Company Page"
                                  : "Personal"}
                              </Badge>
                            )}
                            {!channel.connected && isBluesky && (
                              <Badge variant="secondary" className="text-[10px] py-0 px-1.5">
                                Direct Login
                              </Badge>
                            )}
                            {needsKeys && (
                              <Badge
                                variant="outline"
                                className="text-[10px] py-0 px-1.5 text-amber-700 border-amber-300 dark:text-amber-300"
                              >
                                Needs OAuth Keys
                              </Badge>
                            )}
                          </div>

                          {channel.connected && (channel.account_name || channel.handle) ? (
                            <span className="text-xs text-muted-foreground truncate">
                              {channel.account_type === "organization"
                                ? channel.account_name || channel.handle
                                : `@${channel.handle || channel.account_name}`}
                            </span>
                          ) : needsKeys &&
                            channel.missing_keys &&
                            channel.missing_keys.length > 0 ? (
                            <span className="text-[11px] text-muted-foreground truncate">
                              Configure in Super Admin → Channel Platforms ({channel.missing_keys.join(", ")})
                            </span>
                          ) : isBluesky && !channel.connected ? (
                            <span className="text-xs text-muted-foreground">
                              Connect directly with your Bluesky handle &amp; App Password
                            </span>
                          ) : isLinkedIn && !channel.connected ? (
                            <span className="text-xs text-muted-foreground">
                              Supports Personal Profile &amp; Company Page
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              Not connected yet
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {channel.connected && isLinkedIn && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="gap-1.5 flex-1 sm:flex-none"
                            onClick={() => setLinkedInChannelId(channel.id)}
                          >
                            <ArrowLeftRight className="size-3.5" />
                            Switch
                          </Button>
                        )}
                        <Button
                          variant={channel.connected ? "outline" : "default"}
                          size="sm"
                          className={cn(
                            "flex-1 sm:flex-none",
                            channel.connected &&
                              "text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/25"
                          )}
                          disabled={
                            connectMutation.isPending ||
                            disconnectMutation.isPending
                          }
                          onClick={() =>
                            channel.connected
                              ? handleDisconnect(channel.user_channel_id!)
                              : handleConnect(channel)
                          }
                        >
                          {((connectMutation.isPending &&
                            connectMutation.variables?.channelTypeId === channel.id) ||
                            (disconnectMutation.isPending &&
                              disconnectMutation.variables ===
                                channel.user_channel_id)) && (
                            <Spinner className="size-3.5 mr-1.5" />
                          )}
                          {channel.connected ? "Disconnect" : "Connect"}
                        </Button>
                      </div>
                    </div>
                  );
                })}
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={shouldOpenBluesky}
        onOpenChange={(open) => {
          setIsBlueskyOpen(open);
        }}
      >
        <DialogContent className="w-[calc(100vw-1rem)] max-w-md liquid-glass-strong">
          <DialogHeader>
            <DialogTitle>Connect Real Bluesky Account</DialogTitle>
            <DialogDescription>
              Bluesky connects directly with your handle and an App Password —
              no developer app setup needed.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              blueskyMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="space-y-2">
              <Label htmlFor="bsky-handle">Bluesky Handle</Label>
              <Input
                id="bsky-handle"
                placeholder="yourname.bsky.social"
                value={blueskyHandle}
                onChange={(e) => setBlueskyHandle(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="bsky-password">App Password</Label>
                <a
                  href="https://bsky.app/settings/app-passwords"
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-primary inline-flex items-center gap-1 underline underline-offset-4"
                >
                  Create App Password
                  <ExternalLink className="size-3" />
                </a>
              </div>
              <Input
                id="bsky-password"
                type="password"
                placeholder="xxxx-xxxx-xxxx-xxxx"
                value={blueskyPassword}
                onChange={(e) => setBlueskyPassword(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsBlueskyOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={blueskyMutation.isPending}>
                {blueskyMutation.isPending ? (
                  <Spinner className="mr-2 size-4" />
                ) : null}
                Connect Bluesky
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <LinkedInConnectDialog
        open={Boolean(linkedInChannelId)}
        onOpenChange={(open) => {
          if (!open) setLinkedInChannelId(null);
        }}
        isLoading={connectMutation.isPending}
        onConfirm={(mode) => {
          if (!linkedInChannelId) return;
          connectMutation.mutate({
            channelTypeId: linkedInChannelId,
            accountMode: mode,
          });
        }}
      />

      <LinkedInSelectPageDialog
        pendingId={selectAccountPendingId}
        onClose={() => {
          router.replace("/settings");
        }}
      />
    </>
  );
}

const ChannelsTab = () => {
  return (
    <Suspense fallback={<ChannelsLoadingSkeleton />}>
      <ChannelTabContent />
    </Suspense>
  );
};

export default ChannelsTab;
