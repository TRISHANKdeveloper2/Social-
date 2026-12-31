"use client";

import { PostType } from "@/types/post.type";
import { useMutation, useQueries, useQueryClient } from "@tanstack/react-query";
import { useQueryState } from "nuqs";
import { useState } from "react";
import { Tabs, TabsList, TabsTrigger } from "../ui/tabs";
import { Badge } from "../ui/badge";
import ScheduleToolbar from "./schedule-toolbar";
import { Skeleton } from "../ui/skeleton";
import {
  AlarmClockCheck,
  AlertCircle,
  ExternalLink,
  ImageOff,
  LayoutList,
  Pin,
  Plus,
  Send,
  Video,
} from "lucide-react";
import { Button } from "../ui/button";
import { format, formatDistanceToNow, isPast, parseISO } from "date-fns";
import { Card, CardContent, CardFooter } from "../ui/card";
import ChannelAvatar from "../channel-avatar";
import { EditPostDialog } from "./edit-post-dialog";
import { toast } from "sonner";
import { Spinner } from "../ui/spinner";
import { cn } from "@/lib/utils";

type GroupPostType = {
  key: string;
  label: string;
  posts: PostType[];
};

const ListView = ({
  setCreatePostModalOpen,
}: {
  setCreatePostModalOpen: (open: boolean) => void;
}) => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useQueryState("status", {
    defaultValue: "draft",
  });
  const [channelIds, setChannelIds] = useQueryState("channelIds", {
    defaultValue: [],
    parse: (query) => query.split(",").filter(Boolean),
    serialize: (value) => value.join(","),
  });

  const [selectedPostForEdit, setSelectedPostForEdit] = useState<PostType | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

  const [postsQuery, totalsQuery] = useQueries({
    queries: [
      {
        queryKey: ["posts", activeTab, channelIds],
        queryFn: async () => {
          const params = new URLSearchParams();
          params.append("group_by_date", "true");
          if (activeTab) params.append("status", activeTab);
          if (channelIds.length > 0) params.append("channelIds", channelIds.join(","));
          const res = await fetch(`/api/post?${params.toString()}`);
          if (!res.ok) throw new Error("Failed to fetch posts");
          return res.json();
        },
      },
      {
        queryKey: ["posts", "totals", channelIds],
        queryFn: async () => {
          const params = new URLSearchParams();
          if (channelIds.length > 0) params.append("channelIds", channelIds.join(","));
          const res = await fetch(`/api/post/totals?${params.toString()}`);
          if (!res.ok) throw new Error("Failed to fetch totals");
          return res.json();
        },
      },
    ],
  });

  const data = postsQuery.data;
  const isPending = postsQuery.isFetching;
  const totalPosts = totalsQuery.data;
  const isTotalsFetching = totalsQuery.isFetching;

  const publishPostMutation = useMutation({
    mutationFn: async (postId: string) => {
      const res = await fetch(`/api/post/${postId}/publish`, {
        method: "POST",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "Failed to publish post");
      return json;
    },
    onSuccess: (json) => {
      if (json?.published === false) {
        toast.error(json?.error || "Failed to publish post");
      } else {
        toast.success("Post published!");
      }
      queryClient.invalidateQueries({
        predicate: (query) => query.queryKey[0] === "posts",
      });
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to publish post");
    },
  });

  const groupPosts = (data?.groupPosts || []) as GroupPostType[];

  const totalDrafts = totalPosts?.totalDrafts || 0;
  const totalQueue = totalPosts?.totalQueue || 0;
  const totalPublished = totalPosts?.totalPublished || 0;
  const totalFailed = totalPosts?.totalFailed || 0;

  const renderTotalBadge = (total: number) => (
    <Badge variant="secondary" className="min-w-5 h-5 px-1.5 text-[10px] font-mono tabular-nums">
      {isTotalsFetching ? <Spinner className="size-3" /> : total}
    </Badge>
  );

  const toggleChannel = (channelId: string) => {
    setChannelIds((prev) => {
      if (!prev) return [channelId];
      if (prev.includes(channelId)) {
        const filtered = prev.filter((id) => id !== channelId);
        return filtered.length === 0 ? null : filtered;
      }
      return [...prev, channelId];
    });
  };

  const handleEditPost = (post: PostType) => {
    setSelectedPostForEdit(post);
    setIsEditDialogOpen(true);
  };

  const handlePublishNow = (post: PostType) => {
    if (publishPostMutation.isPending) return;
    publishPostMutation.mutate(post.id);
  };

  return (
    <>
      <div className="flex flex-col h-full">
        {/* Responsive Tabs & Toolbar */}
        <div className="flex flex-col gap-3 border-b border-border px-4 py-2 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="overflow-x-auto scrollbar-thin -mx-4 px-4 sm:mx-0 sm:px-0">
            <Tabs value={activeTab || "draft"} onValueChange={(val) => setActiveTab(val)}>
              <TabsList variant="line" className="gap-1 sm:gap-3 w-max">
                <TabsTrigger value="draft" className="gap-1.5 text-xs sm:text-sm">
                  Draft {renderTotalBadge(totalDrafts)}
                </TabsTrigger>
                <TabsTrigger value="queue" className="gap-1.5 text-xs sm:text-sm">
                  Queue {renderTotalBadge(totalQueue)}
                </TabsTrigger>
                <TabsTrigger value="published" className="gap-1.5 text-xs sm:text-sm">
                  Published {renderTotalBadge(totalPublished)}
                </TabsTrigger>
                <TabsTrigger value="failed" className="gap-1.5 text-xs sm:text-sm">
                  Failed {renderTotalBadge(totalFailed)}
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          <ScheduleToolbar
            viewType="list"
            channelIds={channelIds}
            toggleChannel={toggleChannel}
            selectedStatus={activeTab}
            setSelectedStatus={setActiveTab}
          />
        </div>

        {/* Feed Content */}
        <div className="flex-1 px-4 py-5 sm:p-6">
          <div className="max-w-4xl mx-auto w-full space-y-6">
            {isPending ? (
              <div className="space-y-6">
                {Array.from({ length: 2 }).map((_, index) => (
                  <div key={index} className="space-y-3">
                    <Skeleton className="h-6 w-44 rounded-md" />
                    <Skeleton className="h-[180px] w-full rounded-xl" />
                  </div>
                ))}
              </div>
            ) : groupPosts.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/20 px-6 py-16 text-center">
                <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-muted mb-4">
                  <LayoutList className="size-6 text-muted-foreground" />
                </div>
                <h3 className="text-base font-semibold capitalize text-foreground">
                  No {activeTab === "queue" ? "scheduled" : activeTab} posts yet
                </h3>
                <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
                  Connect a channel and create your first post to build out your publishing queue.
                </p>
                <Button className="mt-5 gap-1.5" onClick={() => setCreatePostModalOpen(true)}>
                  <Plus className="size-4" />
                  Create Post
                </Button>
              </div>
            ) : (
              <div className="w-full space-y-8">
                {groupPosts.map((group) => (
                  <div key={group.key} className="space-y-4">
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                      {group.label}
                    </h2>
                    <div className="space-y-4">
                      {group.posts.map((post) => {
                        const scheduleDate = parseISO(post.scheduled_at);
                        const channel = post.user_channels?.channel_types;
                        const previewImage = post.images?.[0]?.url;
                        const isOverdue =
                          isPast(scheduleDate) &&
                          (post.status === "queue" || post.status === "draft");

                        return (
                          <div
                            key={post.id}
                            className="grid gap-2 lg:grid-cols-[110px_minmax(0,1fr)] lg:gap-4"
                          >
                            <div className="flex items-center justify-between lg:flex-col lg:items-start lg:justify-start lg:pt-4 gap-1">
                              <span className="text-sm font-semibold font-mono text-foreground">
                                {format(scheduleDate, "h:mm a")}
                              </span>
                              <div
                                className={cn(
                                  "inline-flex items-center gap-1 text-xs font-medium",
                                  isOverdue ? "text-destructive" : "text-muted-foreground"
                                )}
                              >
                                <Pin className="size-3" />
                                <span className="capitalize">
                                  {isOverdue
                                    ? "Overdue"
                                    : post.status === "draft"
                                      ? "Draft"
                                      : post.status === "published"
                                        ? "Sent"
                                        : "Scheduled"}
                                </span>
                              </div>
                            </div>

                            <Card className="py-0 gap-0 overflow-hidden transition-colors hover:border-foreground/20">
                              <CardContent className="grid gap-4 p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_220px]">
                                <div className="space-y-3 min-w-0">
                                  {channel ? (
                                    <ChannelAvatar
                                      type={channel.type}
                                      color={channel.color}
                                      profileImage={post.user_channels?.profile_image}
                                      name={post.user_channels?.handle || channel.name}
                                    />
                                  ) : null}

                                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground line-clamp-4 break-words">
                                    {post.content}
                                  </p>
                                  {post.status === "failed" && post.error_message && (
                                    <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                                      <AlertCircle className="size-3.5 mt-0.5 shrink-0" />
                                      <span className="leading-snug break-words">{post.error_message}</span>
                                    </div>
                                  )}
                                </div>

                                <div className="h-[140px] md:h-[150px] overflow-hidden rounded-xl border border-border bg-muted/35">
                                  {previewImage ? (
                                    <img
                                      src={previewImage}
                                      alt="Post media"
                                      className="h-full w-full object-cover"
                                    />
                                  ) : post.video_url ? (
                                    <a
                                      href={post.video_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="flex h-full min-h-[110px] flex-col items-center justify-center gap-1.5 px-4 text-center text-xs text-muted-foreground hover:text-foreground transition-colors"
                                    >
                                      <Video className="size-6 text-red-500" />
                                      <span className="font-medium text-foreground">Video attached</span>
                                      <span className="truncate max-w-full underline">{post.video_url}</span>
                                    </a>
                                  ) : (
                                    <div className="flex h-full flex-col items-center justify-center gap-1.5 text-xs text-muted-foreground">
                                      <ImageOff className="size-4 opacity-60" />
                                      <span>No media</span>
                                    </div>
                                  )}
                                </div>
                              </CardContent>

                              <CardFooter className="flex flex-col items-start gap-3 border-t border-border bg-muted/20 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                                <p className="text-xs text-muted-foreground">
                                  {post.status === "published" ? (
                                    <>
                                      Published via{" "}
                                      <span className="font-medium text-foreground">
                                        {channel?.name || "Channel"}
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      Created{" "}
                                      <span className="font-medium text-foreground">
                                        {formatDistanceToNow(parseISO(post.created_at))}
                                      </span>{" "}
                                      ago
                                    </>
                                  )}
                                </p>

                                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                                  {post.published_url && post.status === "published" ? (
                                    <Button asChild size="sm" variant="outline" className="w-full sm:w-auto">
                                      <a
                                        href={post.published_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                      >
                                        <ExternalLink className="size-3.5" />
                                        View Post
                                      </a>
                                    </Button>
                                  ) : (
                                    <>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="flex-1 sm:flex-none"
                                        onClick={() => handleEditPost(post)}
                                      >
                                        <AlarmClockCheck className="size-3.5" />
                                        Reschedule
                                      </Button>

                                      {(post.status === "draft" || post.status === "failed") && (
                                        <Button
                                          size="sm"
                                          className="flex-1 sm:flex-none"
                                          disabled={publishPostMutation.isPending}
                                          onClick={() => handlePublishNow(post)}
                                        >
                                          {publishPostMutation.isPending ? (
                                            <Spinner className="size-3.5" />
                                          ) : (
                                            <Send className="size-3.5" />
                                          )}
                                          Publish Now
                                        </Button>
                                      )}
                                    </>
                                  )}
                                </div>
                              </CardFooter>
                            </Card>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <EditPostDialog
        open={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        post={
          selectedPostForEdit
            ? {
                id: selectedPostForEdit.id,
                content: selectedPostForEdit.content,
                images: selectedPostForEdit.images || [],
                videoUrl: selectedPostForEdit.video_url ?? null,
                scheduledDate: selectedPostForEdit.scheduled_at,
                userChannelId: selectedPostForEdit.user_channel_id || "",
                channel: selectedPostForEdit.user_channels?.channel_types
                  ? {
                      ...selectedPostForEdit.user_channels.channel_types,
                      profile_image: selectedPostForEdit.user_channels.profile_image,
                      handle: selectedPostForEdit.user_channels.handle,
                    }
                  : null,
              }
            : null
        }
      />
    </>
  );
};

export default ListView;
