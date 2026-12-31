"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { PlusSignIcon } from "@hugeicons/core-free-icons";
import {
  Calendar,
  CreditCard,
  Lightbulb,
  Plus,
  PlusCircle,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import Logo from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ChannelTypeEnum, getChannelIcon, getChannelUrl } from "@/constants/channels";
import { ChannelType } from "@/types/channel.type";
import { useAuth } from "@/components/auth-provider";
import UserMenu, { formatRoleLabel } from "@/components/user-menu";
import { Badge } from "@/components/ui/badge";
import ChannelAvatar from "@/components/channel-avatar";
import CreatePostDialog from "@/components/schedule/create-post-dialog";
import WorkspaceSwitcher from "@/components/workspace-switcher";
import {
  LinkedInConnectDialog,
  type LinkedInAccountMode,
} from "@/components/settings/linkedin-connect-dialog";

const workspaceNav = [
  { name: "Schedule", href: "/schedule", icon: Calendar },
  { name: "Ideas", href: "/ideas", icon: Lightbulb },
];

const accountNav = [
  { name: "Billing", href: "/billing", icon: CreditCard },
  { name: "Settings", href: "/settings", icon: Settings },
];

const AppSidebar = () => {
  const pathname = usePathname();
  const { state, isMobile, setOpenMobile } = useSidebar();
  const isCollapsed = state === "collapsed" && !isMobile;
  const { user } = useAuth();
  const isAdmin = user?.role === "admin" || user?.role === "super_admin";
  const [isCreatePostOpen, setIsCreatePostOpen] = useState<boolean>(false);
  const [linkedInChannelId, setLinkedInChannelId] = useState<string | null>(null);

  const secondaryNav = isAdmin
    ? [...accountNav, { name: "Admin Panel", href: "/admin", icon: ShieldCheck }]
    : accountNav;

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
      if (!res.ok) {
        throw new Error(data.error || "Failed to connect channel");
      }
      return data;
    },
    onSuccess: ({ url }) => {
      setLinkedInChannelId(null);
      window.location.href = url;
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to connect channel");
    },
  });

  const { data: channelsData, isPending } = useQuery({
    queryKey: ["channels"],
    queryFn: async () => {
      const res = await fetch("/api/channel");
      const data = await res.json();
      return data;
    },
  });

  const channels = (channelsData?.channels || []) as ChannelType[];
  const unconnectedChannels = channels.filter(
    (channel: ChannelType) => !channel.connected
  );
  const connectedChannels = channels.filter(
    (channel: ChannelType) => channel.connected
  );

  const connectedCount = channelsData?.connectedCount || 0;
  const totalChannels = channelsData?.totalChannels || 0;
  const limitedChannels = unconnectedChannels.slice(0, 4);
  const progressPct =
    totalChannels > 0 ? Math.min(100, Math.round((connectedCount / totalChannels) * 100)) : 0;

  const handleConnect = (channel: ChannelType) => {
    if (channel.type === ChannelTypeEnum.LINKEDIN) {
      closeMobile();
      setLinkedInChannelId(channel.id);
      return;
    }
    if (connectMutation.isPending) return;
    connectMutation.mutate({ channelTypeId: channel.id });
  };

  const closeMobile = () => {
    if (isMobile) setOpenMobile(false);
  };

  return (
    <>
      <Sidebar collapsible="icon" className="border-r border-sidebar-border">
        <SidebarHeader className={cn("px-3 pt-4 pb-2", isCollapsed && "px-2")}>
          <div className={cn("flex items-center", isCollapsed ? "justify-center" : "justify-between px-1")}>
            <Link href="/schedule" onClick={closeMobile}>
              <Logo hideName={isCollapsed} size="sm" />
            </Link>
          </div>

          <WorkspaceSwitcher isCollapsed={isCollapsed} />

          <Button
            className="mt-2.5 w-full shadow-xs"
            size={isCollapsed ? "icon" : "default"}
            onClick={() => {
              closeMobile();
              setIsCreatePostOpen(true);
            }}
          >
            <Plus className="size-4" />
            {!isCollapsed && <span>New Post</span>}
          </Button>
        </SidebarHeader>

        <SidebarContent className={cn("scrollbar-thin", !isCollapsed && "px-1.5")}>
          {/* Workspace Nav */}
          <SidebarGroup>
            {!isCollapsed && (
              <SidebarGroupLabel className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                Workspace
              </SidebarGroupLabel>
            )}
            <SidebarGroupContent>
              <SidebarMenu>
                {workspaceNav.map((item) => {
                  const active = pathname === item.href;
                  return (
                    <SidebarMenuItem key={item.name}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={item.name}
                        className={cn(
                          "h-9 rounded-lg font-medium transition-colors",
                          active &&
                            "bg-primary/10! text-primary! hover:bg-primary/15! font-semibold"
                        )}
                      >
                        <Link href={item.href} onClick={closeMobile}>
                          <item.icon className="size-4" />
                          <span className="text-[13px]">{item.name}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          {/* Connected Channels */}
          {connectedChannels.length > 0 && (
            <SidebarGroup className={cn(isCollapsed && "px-1")}>
              {!isCollapsed && (
                <SidebarGroupLabel className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                  Connected
                </SidebarGroupLabel>
              )}
              <SidebarGroupContent>
                <SidebarMenu>
                  {isPending ? (
                    <div className="flex flex-col gap-2 px-1">
                      <Skeleton className="h-8 w-full" />
                      <Skeleton className="h-8 w-full" />
                    </div>
                  ) : (
                    connectedChannels.map((channel: ChannelType) => {
                      const url =
                        channel.profile_url ||
                        `${getChannelUrl(channel.type)}/${channel.handle}`;
                      return (
                        <SidebarMenuItem key={channel.id}>
                          <SidebarMenuButton
                            asChild
                            tooltip={channel.account_name || channel.handle || channel.name}
                            className="h-9 rounded-lg"
                          >
                            <a
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                              className="w-full flex items-center gap-2"
                            >
                              <ChannelAvatar
                                size="sm"
                                className="w-full flex items-center gap-2"
                                type={channel.type}
                                color={channel.color}
                                profileImage={channel.profile_image}
                                name={
                                  !isCollapsed
                                    ? channel.account_name || channel.handle || channel.name
                                    : ""
                                }
                              />
                            </a>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      );
                    })
                  )}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}

          {/* Unconnected Channels */}
          <SidebarGroup className={cn(isCollapsed && "px-1")}>
            {!isCollapsed && (
              <SidebarGroupLabel className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                Quick Connect
              </SidebarGroupLabel>
            )}
            <SidebarGroupContent>
              <SidebarMenu>
                {isPending ? (
                  <div className="flex flex-col gap-2 px-1">
                    <Skeleton className="h-8 w-full" />
                    <Skeleton className="h-8 w-full" />
                    <Skeleton className="h-8 w-full" />
                  </div>
                ) : (
                  <>
                    {limitedChannels.map((channel: ChannelType) => {
                      const icon = getChannelIcon(channel.type);
                      return (
                        <SidebarMenuItem key={channel.id}>
                          <SidebarMenuButton
                            asChild
                            tooltip={`Connect ${channel.name}`}
                            className="h-9 rounded-lg"
                          >
                            <button
                              type="button"
                              className="w-full flex items-center gap-2"
                              disabled={connectMutation.isPending}
                              onClick={() => handleConnect(channel)}
                            >
                              <span className="relative shrink-0">
                                {icon ? (
                                  <HugeiconsIcon
                                    icon={icon}
                                    color="currentColor"
                                    className="text-white! size-5! p-1 rounded-md"
                                    style={{ background: channel.color }}
                                  />
                                ) : null}
                                <span className="absolute -right-1 -bottom-0.5 p-0.5 bg-sidebar rounded-full">
                                  <HugeiconsIcon
                                    icon={PlusSignIcon}
                                    className="size-2!"
                                  />
                                </span>
                              </span>
                              {!isCollapsed && (
                                <span className="truncate text-[13px]">{channel.name}</span>
                              )}
                            </button>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      );
                    })}
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        asChild
                        tooltip="Manage all channels"
                        className="h-9 rounded-lg text-muted-foreground hover:text-foreground"
                      >
                        <Link href="/settings" onClick={closeMobile}>
                          <PlusCircle className="size-4" />
                          <span className="text-[13px]">All channels</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </>
                )}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          {/* Manage Nav */}
          <SidebarGroup>
            {!isCollapsed && (
              <SidebarGroupLabel className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                Account
              </SidebarGroupLabel>
            )}
            <SidebarGroupContent>
              <SidebarMenu>
                {secondaryNav.map((item) => {
                  const active = pathname === item.href;
                  return (
                    <SidebarMenuItem key={item.name}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={item.name}
                        className={cn(
                          "h-9 rounded-lg font-medium transition-colors",
                          active &&
                            "bg-primary/10! text-primary! hover:bg-primary/15! font-semibold"
                        )}
                      >
                        <Link href={item.href} onClick={closeMobile}>
                          <item.icon className="size-4" />
                          <span className="text-[13px]">{item.name}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter className="border-t border-sidebar-border p-3 space-y-3">
          {!isCollapsed && (
            <div className="rounded-lg border border-border bg-card/80 p-2.5">
              <div className="flex items-center justify-between text-[11px] mb-1.5">
                <span className="font-medium text-foreground">Channels</span>
                <span className="font-mono text-muted-foreground">
                  {connectedCount}/{totalChannels || 0}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          <div
            className={cn(
              "flex items-center gap-2.5 min-w-0",
              isCollapsed && "justify-center"
            )}
          >
            <UserMenu size="sm" />
            {!isCollapsed && (
              <div className="flex flex-col min-w-0 flex-1">
                <span className="text-[13px] font-medium truncate text-foreground">
                  {user?.name || user?.email}
                </span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  {user?.role && (
                    <Badge
                      variant="secondary"
                      className="w-fit text-[10px] py-0 px-1.5 font-normal"
                    >
                      {formatRoleLabel(user.role)}
                    </Badge>
                  )}
                  {user?.plan && (
                    <span className="text-[10px] uppercase tracking-wide font-mono text-muted-foreground">
                      {user.plan}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </SidebarFooter>
      </Sidebar>

      <CreatePostDialog open={isCreatePostOpen} onOpenChange={setIsCreatePostOpen} />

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
    </>
  );
};

export default AppSidebar;