"use client";

import { Suspense, useState, useEffect } from "react";
import { toast } from "sonner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { Copy, ExternalLink } from "lucide-react";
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

function ChannelTabContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const [isBlueskyOpen, setIsBlueskyOpen] = useState(false);
  const [blueskyHandle, setBlueskyHandle] = useState("");
  const [blueskyPassword, setBlueskyPassword] = useState("");
  const [linkedInChannelId, setLinkedInChannelId] = useState<string | null>(null);

  const selectAccountPendingId = searchParams.get("selectAccount");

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
    const error = searchParams.get("error");
    const channelType = searchParams.get("channelType");
    const isDemo = searchParams.get("demo") === "true";

    if (!connected && !error) return;
    queryClient.invalidateQueries({ queryKey: ["channels"] });
    if (connected === "true") {
      toast.success(
        isDemo
          ? `Connected to ${channelType} (Demo mode)`
          : `Successfully connected to ${channelType}`
      );
    } else if (error) {
      toast.error(
        channelType
          ? `Failed to connect ${channelType}: ${error}`
          : `Connection failed: ${error}`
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
      <Card>
        <CardHeader>
          <CardTitle>Channels</CardTitle>
          <CardDescription>
            Connect your real social media accounts to schedule and publish
            posts.
          </CardDescription>
          {callbackUrl && (
            <div className="mt-3 rounded-lg border bg-muted/40 p-3 text-xs space-y-1.5">
              <p className="font-medium text-foreground">
                OAuth Redirect / Callback URL (use this in Twitter, LinkedIn,
                Meta &amp; Google Developer Apps)
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <code className="flex-1 min-w-0 truncate rounded-md bg-background px-2.5 py-1.5 border font-mono text-[11px]">
                  {callbackUrl}
                </code>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={copyCallbackUrl}
                  className="h-8 gap-1.5 shrink-0 w-full sm:w-auto"
                >
                  <Copy className="size-3.5" />
                  Copy URL
                </Button>
              </div>
            </div>
          )}
        </CardHeader>

        <CardContent>
          <div className="space-y-3">
            {isPending
              ? Array.from({ length: 6 }).map((_, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between rounded-xl border p-4"
                  >
                    <div className="flex items-center gap-3">
                      <Skeleton className="size-6 rounded-sm bg-secondary" />
                      <Skeleton className="h-5 w-24 bg-secondary" />
                    </div>
                    <Skeleton className="h-8 w-20 bg-secondary" />
                  </div>
                ))
              : channels?.map((channel) => {
                  const icon = getChannelIcon(channel.type);
                  const isBluesky = channel.type === ChannelTypeEnum.BLUESKY;
                  const needsKeys =
                    !channel.connected &&
                    !isBluesky &&
                    channel.oauth_configured === false;
                  return (
                    <div
                      key={channel.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="relative shrink-0">
                          {icon ? (
                            <HugeiconsIcon
                              icon={icon}
                              color="currentColor"
                              className="text-white! size-6! p-1 rounded-sm"
                              style={{ background: channel.color }}
                            />
                          ) : null}

                          <div
                            className={cn(
                              "absolute -right-1 bottom-0 p-0.5 bg-white dark:bg-background rounded-xs",
                              {
                                "bg-transparent p-0 rounded-full -bottom-1 -right-0.5":
                                  channel.connected,
                              }
                            )}
                          >
                            {channel.connected ? (
                              <div className="size-2.5 bg-primary rounded-full" />
                            ) : (
                              <HugeiconsIcon
                                icon={PlusSignIcon}
                                className="size-2!"
                              />
                            )}
                          </div>
                        </span>

                        <div className="flex flex-col min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium">{channel.name}</span>
                            {channel.connected && channel.is_demo && (
                              <Badge
                                variant="outline"
                                className="text-[10px] py-0 px-1.5"
                              >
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
                            {channel.connected &&
                              channel.type === ChannelTypeEnum.LINKEDIN && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] py-0 px-1.5"
                                >
                                  {channel.account_type === "organization"
                                    ? "Company Page"
                                    : "Personal"}
                                </Badge>
                              )}
                            {!channel.connected && isBluesky && (
                              <Badge
                                variant="secondary"
                                className="text-[10px] py-0 px-1.5"
                              >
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
                            <span className="text-xs text-muted-foreground">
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
                            <span className="text-[11px] text-muted-foreground">
                              Connect directly with your Bluesky handle &amp; App
                              Password
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <Button
                        variant={channel.connected ? "destructive" : "default"}
                        size="sm"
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
                          <Spinner className="size-4" />
                        )}
                        {channel.connected ? "Disconnect" : "Connect"}
                      </Button>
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
        <DialogContent>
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
    <Suspense
      fallback={
        <div className="text-sm text-muted-foreground">Loading channels...</div>
      }
    >
      <ChannelTabContent />
    </Suspense>
  );
};

export default ChannelsTab;
