"use client";

import { ChevronDown, Filter, LayoutGrid } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Command, CommandList, CommandGroup, CommandItem } from "@/components/ui/command";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { ChannelType } from "@/types/channel.type";
import ChannelAvatar from "../channel-avatar";

interface ScheduleToolbarProps {
  viewType?: "calendar" | "list";
  channelIds: string[];
  toggleChannel: (id: string) => void;
  selectedStatus: string;
  setSelectedStatus: (status: string) => void;
}

const statusOptions = [
  { id: "all", label: "All Posts" },
  { id: "draft", label: "Drafts" },
  { id: "queue", label: "Queue" },
  { id: "published", label: "Published" },
  { id: "failed", label: "Failed" },
];

const ScheduleToolbar = ({
  viewType = "calendar",
  channelIds,
  toggleChannel,
  selectedStatus,
  setSelectedStatus,
}: ScheduleToolbarProps) => {
  const { data: channelsData } = useQuery({
    queryKey: ["channels-connected"],
    queryFn: async () => {
      const res = await fetch("/api/channel?filter=connected");
      if (!res.ok) throw new Error("Failed to fetch channels");
      return res.json();
    },
  });
  const connectedChannels = channelsData?.channels || [];

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {viewType === "calendar" && (
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs font-medium">
              <Filter className="size-3.5 text-muted-foreground" />
              <span>
                {statusOptions.find((s) => s.id === selectedStatus)?.label || "All Posts"}
              </span>
              <ChevronDown className="size-3.5 text-muted-foreground" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-48 p-1.5" align="end">
            <div className="space-y-0.5">
              {statusOptions.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={cn(
                    "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-muted transition-colors",
                    selectedStatus === option.id && "bg-muted font-medium"
                  )}
                  onClick={() => setSelectedStatus(option.id)}
                >
                  <Checkbox
                    checked={selectedStatus === option.id}
                    className="pointer-events-none"
                  />
                  <span>{option.label}</span>
                </button>
              ))}
            </div>
          </PopoverContent>
        </Popover>
      )}

      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs font-medium">
            <LayoutGrid className="size-3.5 text-muted-foreground" />
            <span>Channels</span>
            {channelIds && channelIds.length > 0 && (
              <Badge variant="default" className="h-4 min-w-4 px-1 text-[10px] font-mono">
                {channelIds.length}
              </Badge>
            )}
            <ChevronDown className="size-3.5 text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[min(20rem,calc(100vw-2rem))] p-0" align="end">
          <Command>
            <CommandList>
              <CommandGroup heading="Connected Channels">
                {connectedChannels.length === 0 ? (
                  <div className="py-5 px-3 text-center">
                    <p className="text-xs text-muted-foreground mb-3">
                      No channels connected yet
                    </p>
                    <Button size="sm" asChild>
                      <Link href="/settings">Connect Channel</Link>
                    </Button>
                  </div>
                ) : (
                  connectedChannels.map((channel: ChannelType) => (
                    <CommandItem
                      key={channel.id}
                      onSelect={() => toggleChannel(channel.user_channel_id!)}
                      className="flex items-center justify-between gap-2 px-2.5 py-2"
                    >
                      <ChannelAvatar
                        size="sm"
                        className="flex-1 flex items-center justify-start gap-2 min-w-0"
                        type={channel.type}
                        color={channel.color}
                        profileImage={channel.profile_image}
                        name={channel.handle || channel.name}
                      />
                      <Checkbox
                        checked={channelIds.includes(channel.user_channel_id!)}
                        className="shrink-0"
                      />
                    </CommandItem>
                  ))
                )}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
};

export default ScheduleToolbar;