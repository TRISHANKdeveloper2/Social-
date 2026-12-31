"use client"
import * as React from "react"
import { parse, set } from "date-fns"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
    Wand2,
    ScanEye,
    Lightbulb,
    Video,
} from "lucide-react"
import { ScheduleDatePicker } from "./schedule-date-picker"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { HugeiconsIcon } from "@hugeicons/react"
import { ChannelType } from "@/types/channel.type"
import { ButtonGroup } from "../ui/button-group"
import { Spinner } from "../ui/spinner"
import { ImageObject } from "@/types/post.type"
import { POST_STATUS, PostStatus } from "@/constants/post"
import { getChannelIcon } from "@/constants/channels"
import ContentTextarea from "../content-textarea"
import IdeasList from "./ideas-list"
import PreviewPanel from "./preview"
import { AIAssistant } from "./ai-assitant"

interface EditPostDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    post: {
        id: string
        content: string
        images: ImageObject[]
        videoUrl?: string | null
        userChannelId: string
        scheduledDate: string
        channel?: ChannelType | null
    } | null
}

type ActionTabType = "ideas" | "ai" | "preview"

const rightTabs = [
    { id: "ideas" as ActionTabType, label: "Ideas", icon: Lightbulb },
    { id: "ai" as ActionTabType, label: "AI Assistant", icon: Wand2 },
    { id: "preview" as ActionTabType, label: "Preview", icon: ScanEye },
]

export function EditPostDialog({
    open,
    onOpenChange,
    post
}: EditPostDialogProps) {


    const queryClient = useQueryClient();

    const updatePostMutation = useMutation({
        mutationFn: async ({ postId, content, images, videoUrl, scheduledAt, status }: {
            postId: string,
            content: string,
            images: ImageObject[],
            videoUrl?: string | null,
            scheduledAt: string,
            status?: PostStatus,
            userChannelId: string
        }) => {
            const response = await fetch(`/api/post/${postId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    content,
                    images,
                    video_url: videoUrl || null,
                    scheduledAt,
                    status
                })
            });
            const json = await response.json().catch(() => null);
            if (!response.ok) throw new Error(json?.error || "Failed to update post");
            return json;
        },
        onSuccess: (data, variables) => {
            toast.success(`Post ${variables.status === POST_STATUS.DRAFT ? "saved to drafts" : "rescheduled"} successfully!`);
            queryClient.invalidateQueries({ queryKey: ["posts"] });
            onOpenChange(false);
        },
        onError: (error: any) => {
            console.error("Update error:", error);
            toast.error(error.message);
        }
    });

    const [content, setContent] = React.useState("")
    const [images, setImages] = React.useState<ImageObject[]>([])
    const [videoUrl, setVideoUrl] = React.useState("")
    const [date, setDate] = React.useState<Date | undefined>(new Date())
    const [time, setTime] = React.useState<string>("")
    const [selectedRightTab, setSeletedRightTab] = React.useState<ActionTabType | null>(null)

    // Sync state when post changes
        React.useEffect(() => {
            if (post) {
                setContent(post.content)
                setImages(post.images ?? [])
                setVideoUrl(post.videoUrl ?? "")
                const date = new Date(post.scheduledDate)
                setDate(date)
                // Extract time from scheduledDate
                const hours = date.getHours()
                const minutes = date.getMinutes()
                const ampm = hours >= 12 ? "PM" : "AM"
                const h = hours % 12 || 12
                const m = minutes.toString().padStart(2, "0")
                setTime(`${h}:${m} ${ampm}`)
            }
        }, [post])

    const channel = post?.channel
    const icon = channel ? getChannelIcon(channel.type) : null

    const handleUpdate = (status?: PostStatus) => {
        if (!post) return
        if (
            status !== POST_STATUS.DRAFT &&
            channel?.type === "YOUTUBE" &&
            !videoUrl.trim()
        ) {
            toast.error("Please add a Video URL for YouTube Shorts (direct .mp4 or public Google Drive link).")
            return
        }
        const parsedTime = parse(time, "h:mm a", new Date())
        const finalDate = set(date || new Date(), {
            hours: parsedTime.getHours(),
            minutes: parsedTime.getMinutes(),
            seconds: 0,
            milliseconds: 0
        })

        updatePostMutation.mutate({
            postId: post.id,
            content,
            images,
            videoUrl: videoUrl.trim() || null,
            scheduledAt: finalDate.toISOString(),
            status: status,
            userChannelId: post.userChannelId
        });
    }

    const handleAddIdea = (idea: any) => {
        setContent(idea.description || "")
        setImages(idea.images || [])
    }

    const handleSelectRightTab = (tab: ActionTabType) => {
        setSeletedRightTab((prev) => (prev === tab ? null : tab))
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className={cn(
                "w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] sm:max-w-[700px] max-h-[92dvh] flex flex-col gap-0 p-0 overflow-hidden",
                selectedRightTab && "lg:max-w-[980px]"
            )}>
                <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
                    <DialogHeader className="shrink-0 px-4 py-3 pr-11 sm:px-6 border-b">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <DialogTitle className="text-base font-semibold">Edit Post</DialogTitle>
                            <div className="flex items-center gap-1">
                                {rightTabs.map((tab) => (
                                    <Button
                                        key={tab.id}
                                        size="sm"
                                        variant={selectedRightTab === tab.id ? "default" : "ghost"}
                                        className="h-8 gap-1.5 px-2.5 text-xs"
                                        onClick={() => handleSelectRightTab(tab.id)}
                                    >
                                        <tab.icon className="h-3.5 w-3.5" />
                                        <span className="hidden sm:inline">{tab.label}</span>
                                    </Button>
                                ))}
                            </div>
                        </div>
                    </DialogHeader>
                    <DialogDescription className="sr-only">Edit scheduled post content and publish time</DialogDescription>

                    {/* ── Main panel ── */}
                    <div className="w-full flex flex-col lg:flex-row flex-1 min-h-0 overflow-y-auto lg:overflow-hidden lg:h-[520px]">

                        {/* Left panel */}
                        <div className="flex flex-1 flex-col min-w-0 lg:overflow-y-auto pb-4">

                            <section className="channel--composer relative flex flex-col px-4 sm:px-6 mt-4">
                                <div className="bg-background rounded-xl border shadow-xs overflow-hidden min-h-[280px] sm:min-h-[380px] flex flex-col p-3 sm:p-4">
                                    <div className="flex-1 relative">
                                        {icon && (
                                            <div className="absolute top-0 left-0">
                                                <HugeiconsIcon
                                                    icon={icon}
                                                    style={{ background: channel?.color }}
                                                    className="size-5 text-white! p-1 rounded-sm"
                                                />
                                            </div>
                                        )}
                                        <div className={cn(icon && "pl-8")}>
                                            <ContentTextarea
                                                value={content}
                                                images={images}
                                                placeholder="Start writing or get inspired by AI..."
                                                minHeight={channel?.type === "YOUTUBE" ? 200 : 260}
                                                contentClass="text-sm sm:text-[15px] placeholder:opacity-50 pt-0!"
                                                showAIAssistant={true}
                                                onAIAssistantClick={() => handleSelectRightTab("ai")}
                                                onChange={setContent}
                                                onImagesChange={setImages}
                                                renderToolbarRight={
                                                    <div className="flex items-center gap-3">
                                                        <span className={cn(
                                                            "text-[10px] font-medium font-mono px-2 py-0.5 rounded-full",
                                                            channel && content.length >= Number(channel.character_limit) * 0.9
                                                                ? "bg-orange-100 text-orange-600 dark:bg-orange-950/50 dark:text-orange-400"
                                                                : "bg-muted text-muted-foreground"
                                                        )}>
                                                            {content.length} / {channel?.character_limit || 280}
                                                        </span>
                                                    </div>
                                                }
                                            />
                                            {channel?.type === "YOUTUBE" && (
                                                <div className="mt-3 rounded-lg border bg-muted/40 p-3 space-y-2">
                                                    <div className="flex items-center gap-1.5 text-xs font-medium">
                                                        <Video className="size-3.5 text-red-500" />
                                                        <Label htmlFor="edit-yt-video-url" className="text-xs font-medium">
                                                            YouTube Shorts / Video URL
                                                        </Label>
                                                    </div>
                                                    <Input
                                                        id="edit-yt-video-url"
                                                        type="url"
                                                        placeholder="https://... (direct .mp4/.mov or public Google Drive link)"
                                                        value={videoUrl}
                                                        onChange={(e) => setVideoUrl(e.target.value)}
                                                        className="h-8 text-xs bg-background"
                                                    />
                                                    <p className="text-[11px] text-muted-foreground leading-snug">
                                                        First line becomes video title. Vertical 9:16 (≤ 60s) publishes as a Short.
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </section>
                        </div>

                        {/* Right Side Panel */}
                        {selectedRightTab && (
                            <aside className="w-full lg:w-[350px] shrink-0 border-t lg:border-t-0 lg:border-l border-border bg-muted/30 flex flex-col lg:overflow-y-auto">
                                <div className="py-4 flex-1 flex flex-col">
                                    {selectedRightTab === "ai" && (
                                        <div className="px-4 sm:px-5 flex flex-col">
                                            <AIAssistant
                                                content={content}
                                                channelId={post?.channel?.id}
                                                onGenerate={(generatedText) => {
                                                    setContent(generatedText)
                                                }}
                                            />
                                        </div>
                                    )}
                                    {selectedRightTab === "ideas" && (
                                        <IdeasList
                                            onSelect={handleAddIdea}
                                        />
                                    )}

                                    {selectedRightTab === "preview" && (
                                        <PreviewPanel
                                            channel={channel || null}
                                            content={{ text: content, images }}
                                        />
                                    )}
                                </div>
                            </aside>
                        )}
                    </div>

                </div>

                <DialogFooter className="shrink-0 border-t px-4 py-3 sm:px-6 m-0!">
                    <div className="w-full flex items-center justify-between gap-2">
                        <Button
                            variant="ghost"
                            size="lg"
                            onClick={() => handleUpdate(POST_STATUS.DRAFT)}
                            disabled={updatePostMutation.isPending}
                        >
                            {updatePostMutation.isPending && updatePostMutation.variables?.status === POST_STATUS.DRAFT && <Spinner />}
                            Save Draft
                        </Button>
                        <ButtonGroup className="p-0!">
                            <ScheduleDatePicker
                                date={date} setDate={setDate} time={time} setTime={setTime}
                                renderButton={(isDatePassed, isTimeNotAvailable) => <Button
                                    size="lg"
                                    className="border py-4.5 px-4"
                                    onClick={() => {
                                        if (isDatePassed || isTimeNotAvailable) {
                                            toast.error("Please select a valid time")
                                            return;
                                        }
                                        handleUpdate()
                                    }}
                                    disabled={updatePostMutation.isPending || !date || !time || isTimeNotAvailable || isDatePassed}
                                >
                                    {updatePostMutation.isPending && updatePostMutation.variables?.status === undefined && <Spinner />}
                                    Schedule Post
                                </Button>}
                            />
                        </ButtonGroup>
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
