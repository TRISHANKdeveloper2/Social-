"use client"
import React, { useEffect, useMemo, useState } from "react";
import { format, parse, set } from "date-fns"
import { getChannelIcon } from "@/constants/channels";
import { ChannelType } from "@/types/channel.type";
import { ImageObject } from "@/types/post.type";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { cn } from "@/lib/utils";
import { AlertTriangle, Lightbulb, ScanEye, Video, Wand2 } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Skeleton } from "../ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import { toast } from "sonner";
import { toggleVariants } from "../ui/toggle";
import ChannelAvatar from "../channel-avatar";
import ContentTextarea from "../content-textarea";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "../ui/accordion";
import { HugeiconsIcon } from "@hugeicons/react";
import IdeasList from "./ideas-list";
import PreviewPanel from "./preview";
import { ButtonGroup } from "../ui/button-group";
import { POST_STATUS, PostStatus } from "@/constants/post";
import { ScheduleDatePicker } from "./schedule-date-picker";
import Link from "next/link";
import { Spinner } from "../ui/spinner";
import { AIAssistant } from "./ai-assitant";

type PropsType = {
    open: boolean
    onOpenChange: (open: boolean) => void
    selectedDate?: Date | null
}

type ChannelContent = {
    text: string
    images: ImageObject[]
    videoUrl?: string
}

type ActionTabType = "ideas" | "ai" | "preview"

const rightTabs = [
    { id: "ideas" as ActionTabType, label: "Ideas", icon: Lightbulb },
    { id: "ai" as ActionTabType, label: "AI Assistant", icon: Wand2 },
    { id: "preview" as ActionTabType, label: "Preview", icon: ScanEye },
]


const CreatePostDialog = ({ open, onOpenChange, selectedDate }: PropsType) => {

    const queryClient = useQueryClient();
    const [globalContent, setGlobalContent] = useState<ChannelContent>({ text: "", images: [] })
    const [channelContent, setChannelContent] = useState<Record<string, ChannelContent>>({})
    const [selectedChannels, setSelectedChannels] = useState<string[]>([])
    const [selectedRightTab, setSelectedRightTab] = useState<ActionTabType | null>(null)
    const [activePreview, setActivePreview] = useState<string>("")
    const [activeAccordion, setActiveAccordion] = useState<string>("")
    const [date, setDate] = useState<Date | undefined>(new Date())
    const [timeSlot, setTimeSlot] = useState<string>("")

    const { data, isPending } = useQuery({
        queryKey: ["channels"],
        queryFn: async () => {
            const res = await fetch("/api/channel");
            const data = await res.json();
            return data
        },
    });

    const channelsData = data?.channels
    const hasConnectedChannel = data?.connectedCount > 0

    const channels = useMemo(() => {
        if (isPending) {
            return []
        }
        return (channelsData || []).map((channel: any) => ({
            ...channel,
            icon: getChannelIcon(channel.type)
        })) as ChannelType[]
    }, [isPending, channelsData])

     useEffect(() => {
       if(selectedDate){
        setDate(selectedDate)
       }
    }, [selectedDate])

   
    useEffect(() => {
        if (channels.length > 0 && Object.keys(channelContent).length === 0) {
            const initialContent: Record<string, ChannelContent> = {}
            channels.forEach(channel => {
                initialContent[channel.id] = { text: "", images: [] }
            })
            setChannelContent(initialContent)
        }
    }, [channels])

    const connectedChannels = channels.filter(channel => channel.connected);
    const selectedChannelsList = channels.filter((channel) => selectedChannels.includes(channel.id))
    const previewChannel = channels.find((c) => c.id === activePreview) ?? null;
    const previewContent = channelContent?.[activePreview] ?? { text: "", images: [] }

    const createPostMutation = useMutation({
        mutationFn: async ({ posts, scheduledAt, status }:
            { posts: any[], scheduledAt: string, status?: PostStatus }) => {
            const response = await fetch("/api/post", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    posts,
                    scheduledAt,
                    status
                })
            });
            const json = await response.json().catch(() => null);
            if (!response.ok) {
                throw new Error(json?.error || "Failed to create posts");
            }
            return json;
        },
        onSuccess: (data, variables) => {
            toast.success(`${data.posts.length} post(s) ${variables.status === POST_STATUS.DRAFT ? 'saved to draft' : 'scheduled'} successfully`);
            queryClient.invalidateQueries({
                predicate: (query) => query.queryKey[0] === "posts",
            });
            handleOpenChange(false)
        },
        onError: (error: any) => {
            console.log("failed to create post", error)
            toast.error(error?.message || "Failed to save post")
        }
    })

    const handleSelectRightTab = (tab: ActionTabType) => {
        setSelectedRightTab((prev) => (prev === tab ? null : tab));
    }

    const handleSelectAll = () => {
        setSelectedChannels((prev) => {
            if (prev.length === connectedChannels.length) {
                setActivePreview("")
                return []
            }

            setChannelContent((prev) => {
                const update = { ...prev }
                connectedChannels.forEach((channel) => {
                    if (!update[channel.id]?.text && globalContent.text) {
                        const limit = Number(channel.character_limit);

                        update[channel.id] = {
                            text: globalContent.text.slice(0, limit),
                            images: [...globalContent.images]
                        }
                    } else if (!update[channel.id]) {
                        update[channel.id] = { text: "", images: [] }
                    }
                })
                return update;
            })
            return connectedChannels.map(channel => channel.id)
        })
    }

    const handleGlobalContentChange = (text: string, images?: ImageObject[]) => {
        setGlobalContent((prev) => ({
            ...prev,
            text,
            images: images || prev.images
        }))
    }

    const handleAccordionChange = (value: string) => {
        setActiveAccordion(value)
        setActivePreview(value)
    }

    const handleTextChange = (
        channelId: string,
        text: string,
        character_limit: number
    ) => {
        const limit = Number(character_limit);
        if (text.length <= limit) {
            setChannelContent((prev) => ({
                ...prev,
                [channelId]: {
                    ...prev[channelId],
                    text
                }
            }))
        }
    }

    const toggleChannel = (channelId: string, character_limit: number) => {
        setSelectedChannels((prev) => {
            if (prev.includes(channelId) && activePreview === channelId) setActivePreview("")
            const isSelected = prev.includes(channelId);

            const newChannels = isSelected ? prev.filter((id) => id != channelId) : [...prev, channelId];

            if (!isSelected) {
                if (globalContent.text && !channelContent[channelId]?.text) {
                    const limit = Number(character_limit);
                    setChannelContent((prev) => ({
                        ...prev,
                        [channelId]: {
                            ...prev[channelId],
                            text: globalContent.text.slice(0, limit),
                            images: [...globalContent.images]
                        }
                    }))
                }
            } else {
                setChannelContent((prev) => ({
                    ...prev,
                    [channelId]: { text: "", images: [] }
                }))
            }
            return newChannels;
        })

        if (!selectedChannels.includes(channelId)) {
            setActiveAccordion(channelId)
            setActivePreview(channelId)
        }
    }

    const handleIdeaSelect = (idea: any) => {
        if (!hasConnectedChannel) {
            toast.error("Connect at least one channel to add idea")
            return
        }
        if (selectedChannels.length === 0) {
            setGlobalContent({
                text: idea.title + "\n\n" + idea.description,
                images: idea.images || []
            })
            return
        }
        setChannelContent((prev) => {
            return ({
                ...prev,
                [activeAccordion]: {
                    text: idea.title + "\n\n" + idea.description,
                    images: idea.images || []
                }
            })
        })
    }

    const handleCreatePost = (status?: PostStatus) => {
        if (selectedChannels.length === 0) {
            toast.error("Select at least one channel")
            return;
        }
        const postToCreate = selectedChannelsList.map((channel) => {
            const content = channelContent[channel.id] ?? { text: "", images: [] }
            return {
                channelTypeId: channel.id,
                content: content.text,
                images: content.images,
                video_url: content.videoUrl?.trim() || null,
            }
        })
        if (postToCreate.some((post) => !post.content)) {
            toast.error("Each selected channel must have content")
            return
        }
        if (status !== POST_STATUS.DRAFT) {
            const missingYtVideo = selectedChannelsList.find(
                (channel) =>
                    channel.type === "YOUTUBE" &&
                    !channelContent[channel.id]?.videoUrl?.trim()
            )
            if (missingYtVideo) {
                toast.error("Please add a Video URL for YouTube Shorts (direct .mp4 or public Google Drive link).")
                return
            }
        }

        const parsedTime = parse(timeSlot, "h:mm a", new Date());
        const scheduleAt = set(date || new Date(), {
            hours: parsedTime.getHours(),
            minutes: parsedTime.getMinutes(),
            seconds: 0,
            milliseconds: 0
        })

        createPostMutation.mutate({
            posts: postToCreate,
            scheduledAt: scheduleAt.toISOString(),
            status
        })
    }


    const handleOpenChange = (open: boolean) => {
        onOpenChange(open);
        setGlobalContent({ text: "", images: [] });
        setChannelContent({});
        setActiveAccordion("")
        setActivePreview("")
        setSelectedRightTab(null)
        setDate(new Date())
        setTimeSlot("")
        setSelectedChannels([])
    }

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className={cn(
                "w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] sm:max-w-[720px] max-h-[92dvh] flex flex-col gap-0 p-0 overflow-hidden",
                selectedRightTab && "lg:max-w-[1020px]"
            )}>
                <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
                    <DialogHeader className="shrink-0 px-4 py-3 pr-11 sm:px-6 border-b">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <DialogTitle className="text-base font-semibold">Create Post</DialogTitle>
                            <div className="flex items-center gap-1">
                                {rightTabs.map((tab) => (
                                    <Button
                                        key={tab.id}
                                        size="sm"
                                        variant={selectedRightTab === tab.id ? "default" : "ghost"}
                                        className={cn("h-8 gap-1.5 px-2.5 text-xs")}
                                        onClick={() => handleSelectRightTab(tab.id)}
                                    >
                                        <tab.icon className="size-3.5" />
                                        <span className="hidden sm:inline">{tab.label}</span>
                                    </Button>
                                ))}
                            </div>
                        </div>
                    </DialogHeader>


                    <div className="w-full flex flex-col lg:flex-row flex-1 min-h-0 overflow-y-auto lg:overflow-hidden lg:h-[560px]">

                        {/* Left — channel list */}
                        <div className="flex flex-1 flex-col min-w-0 lg:overflow-hidden pb-4">
                            <div className="channel--selector py-4 px-4 sm:px-6">
                                {channels?.length > 0 && !isPending && (
                                    <button
                                        className="mb-4 text-[13px] font-medium cursor-pointer"
                                        onClick={handleSelectAll}
                                    >
                                        {selectedChannels.length === connectedChannels.length ? "Unselect all" : "Select all"}
                                    </button>
                                )}
                                <div className="flex flex-wrap gap-4">
                                    {isPending ? (
                                        Array.from({ length: 6 }).map((_, index) => (
                                            <Skeleton key={index} className="size-[50px] rounded-xl" />
                                        ))
                                    ) : (
                                        channels?.map((channel) => {
                                            const selected = selectedChannels.includes(channel.id)
                                            const isConnected = channel.connected
                                            return (
                                                <Tooltip key={channel.id}>
                                                    <TooltipTrigger asChild>
                                                        <button
                                                            style={{ "--channel-color": channel.color } as React.CSSProperties}
                                                            className={cn(
                                                                "relative shrink-0 rounded-xl p-0 transition-all",
                                                                !isConnected ? "cursor-not-allowed" : "cursor-pointer",
                                                                selected ? "ring-2 ring-(--channel-color) ring-offset-1" : "grayscale!"
                                                            )}
                                                            onClick={() => {
                                                                if (!isConnected) {
                                                                    toast.error("Please connect the channel first");
                                                                    return;
                                                                }

                                                                toggleChannel(
                                                                    channel.id,
                                                                    channel.character_limit
                                                                )
                                                            }}>

                                                            <ChannelAvatar
                                                                className=""
                                                                type={channel.type}
                                                                color={channel.color}
                                                                profileImage={channel.profile_image}
                                                            />
                                                        </button>
                                                    </TooltipTrigger>
                                                    <TooltipContent>
                                                        Preview {channel.name}
                                                        {!isConnected && <span className="text-primary"> → Connect Channel</span>}
                                                    </TooltipContent>
                                                </Tooltip>
                                            )
                                        })
                                    )}
                                </div>
                            </div>

                            <div className="channel--content relative flex flex-col px-4 sm:px-6 min-h-[240px] flex-1 lg:overflow-y-auto scrollbar-thin">
                                {selectedChannels.length === 0 ? (
                                    <div className="border rounded-xl p-3 sm:p-4 bg-card">
                                        <ContentTextarea
                                            value={globalContent?.text || ""}
                                            images={globalContent?.images || []}
                                            placeholder="Write your main content here... It will be copied to channels when you select them"
                                            minHeight={220}
                                            showAIAssistant={true}
                                            disabled={!hasConnectedChannel}
                                            contentClass="text-sm placeholder:opacity-50 pt-0!"
                                            onChange={(text) => handleGlobalContentChange(text)}
                                            onImagesChange={(images) =>
                                                handleGlobalContentChange(globalContent.text, images)
                                            }
                                        />
                                    </div>
                                ) : (
                                    <Accordion
                                        type="single"
                                        collapsible
                                        value={activeAccordion}
                                        className="w-full space-y-3"
                                        onValueChange={(val) => {
                                            handleAccordionChange(val)
                                        }}
                                    >
                                        {selectedChannelsList?.map((channel) => {
                                            const content = channelContent[channel.id] || { text: "", images: [] };
                                            const isExpanded = activeAccordion === channel.id;
                                            const icon = getChannelIcon(channel.type);
                                            return (
                                                <AccordionItem
                                                    key={channel.id}
                                                    value={channel.id}
                                                    className="border rounded-xl"
                                                >
                                                    {!isExpanded && (
                                                        <AccordionTrigger
                                                            className="w-full px-3 cursor-pointer [&>svg]:hidden! hover:bg-muted hover:no-underline! justify-start gap-3"
                                                        >
                                                            <span>
                                                                <HugeiconsIcon
                                                                    icon={icon}
                                                                    className={cn(
                                                                        "shrink-0 text-white! size-5! p-[3px] rounded-sm",
                                                                    )}
                                                                    style={{ background: channel.color }}
                                                                />
                                                            </span>
                                                            {content.text ? (
                                                                <p className="text-sm text-muted-foreground/80 truncate flex-1 text-left">
                                                                    {content.text}
                                                                </p>
                                                            ) : (
                                                                <p className="text-sm text-muted-foreground">What would you like to share</p>
                                                            )}
                                                        </AccordionTrigger>
                                                    )}

                                                    <AccordionContent className="overflow-visible">
                                                        <div className="flex pt-3 px-3 gap-3">
                                                            {isExpanded && (
                                                                <span>
                                                                    <HugeiconsIcon
                                                                        icon={icon}
                                                                        className={cn(
                                                                            "shrink-0 text-white! size-5! p-[3px] rounded-sm",
                                                                        )}
                                                                        style={{ background: channel.color }}
                                                                    />
                                                                </span>
                                                            )}

                                                            <div className="flex-1 min-w-0">
                                                                {!content?.text && (
                                                                    <div className="w-full flex items-center gap-2 rounded-md bg-amber-50 px-3 py-1.5 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 mb-2">
                                                                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                                                        <p>Please include at least some text or an attachment.</p>
                                                                    </div>
                                                                )}

                                                                <ContentTextarea
                                                                    value={content?.text || ""}
                                                                    images={content?.images || []}
                                                                    placeholder="Start writing or get inspired by AI"
                                                                    minHeight={220}
                                                                    contentClass="text-sm placeholder:opacity-50 pt-0"
                                                                    showAIAssistant={true}
                                                                    disabled={!channel.connected}
                                                                    onAIAssistantClick={() => {
                                                                        setSelectedRightTab("ai")
                                                                    }}
                                                                    onChange={(text) => handleTextChange(
                                                                        channel.id, text, channel.character_limit
                                                                    )}
                                                                    onImagesChange={(images) => {
                                                                        setChannelContent((prev) => (
                                                                            {
                                                                                ...prev,
                                                                                [channel.id]: {
                                                                                    ...content,
                                                                                    images,
                                                                                }
                                                                            }
                                                                        ))
                                                                    }}

                                                                    renderToolbarRight={
                                                                        <div className="flex items-center gap-3">
                                                                            <span className={cn(
                                                                                "text-[10px] font-medium font-mono px-2 py-0.5 rounded-full",
                                                                                (content?.text?.length || 0) >= Number(channel.character_limit) * 0.9
                                                                                    ? "bg-orange-100 text-orange-600 dark:bg-orange-950/50 dark:text-orange-400"
                                                                                    : "bg-muted text-muted-foreground"
                                                                            )}>
                                                                                {content?.text?.length || 0} / {channel.character_limit}
                                                                            </span>
                                                                        </div>
                                                                    }

                                                                />
                                                                {channel.type === "YOUTUBE" && (
                                                                    <div className="mt-3 rounded-lg border bg-muted/40 p-3 space-y-2">
                                                                        <div className="flex items-center gap-1.5 text-xs font-medium">
                                                                            <Video className="size-3.5 text-red-500" />
                                                                            <Label htmlFor={`yt-video-${channel.id}`} className="text-xs font-medium">
                                                                                YouTube Shorts / Video URL
                                                                            </Label>
                                                                        </div>
                                                                        <Input
                                                                            id={`yt-video-${channel.id}`}
                                                                            type="url"
                                                                            placeholder="https://... (direct .mp4/.mov or public Google Drive link)"
                                                                            value={content?.videoUrl || ""}
                                                                            onChange={(e) => {
                                                                                const val = e.target.value;
                                                                                setChannelContent((prev) => ({
                                                                                    ...prev,
                                                                                    [channel.id]: {
                                                                                        ...content,
                                                                                        videoUrl: val,
                                                                                    },
                                                                                }));
                                                                            }}
                                                                            className="h-8 text-xs bg-background"
                                                                        />
                                                                        <p className="text-[11px] text-muted-foreground leading-snug">
                                                                            First line becomes video title. Vertical 9:16 (≤ 60s) publishes as a Short. Text-only Community Posts API is still in Google pilot.
                                                                        </p>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </AccordionContent>
                                                </AccordionItem>
                                            )
                                        })}
                                    </Accordion>
                                )}

                            </div>
                        </div>


                        {/* Right — channel preview / AI / Ideas */}
                        {selectedRightTab && (
                            <div className="w-full lg:w-[350px] flex flex-col shrink-0 border-t lg:border-t-0 lg:border-l border-border bg-muted/30 lg:overflow-y-auto scrollbar-thin">
                                <div className="py-4 flex-1 flex flex-col">
                                    {selectedRightTab === "ai" && (
                                        <div className="px-4 sm:px-5">
                                            <AIAssistant
                                                content={channelContent[activeAccordion]?.text ||
                                                    globalContent?.text || ""
                                                }
                                                channelId={activeAccordion}
                                                onGenerate={(content: any) => {
                                                    if (globalContent?.text) {
                                                        setGlobalContent((prev) => ({
                                                            ...prev,
                                                            text: content,
                                                        }))
                                                    }
                                                    setChannelContent((prev) => ({
                                                        ...prev,
                                                        [activeAccordion]: {
                                                            ...prev[activeAccordion],
                                                            text: content,
                                                        }
                                                    }))
                                                }}
                                            />
                                        </div>
                                    )}

                                    {selectedRightTab === "ideas" && (
                                        <IdeasList
                                            onSelect={handleIdeaSelect}
                                        />
                                    )}

                                    {selectedRightTab === "preview" && (
                                        <PreviewPanel
                                            channel={previewChannel}
                                            content={previewContent}
                                        />
                                    )}
                                </div>
                            </div>

                        )}

                    </div>
                </div>

                <DialogFooter className="shrink-0 border-t px-4 py-3 sm:px-6 m-0!">
                    {hasConnectedChannel ? (
                        <div className="w-full flex items-center justify-between
                        gap-2
                        ">
                            <Button
                                size="lg"
                                variant="ghost"
                                disabled={createPostMutation.isPending}
                                onClick={() => handleCreatePost(POST_STATUS.DRAFT)}
                            >
                                {createPostMutation.isPending && createPostMutation.variables.status === POST_STATUS.DRAFT && <Spinner />}
                                Save Draft
                            </Button>
                            <ButtonGroup className="p-0!">
                                <ScheduleDatePicker
                                    date={date}
                                    setDate={setDate}
                                    time={timeSlot}
                                    setTime={setTimeSlot}
                                    renderButton={(isDatePassed, isTimeNotAvailable) => <Button
                                        size="lg"
                                        className="border py-4.5 px-4"
                                        disabled={createPostMutation.isPending || !date || !timeSlot || isDatePassed || isTimeNotAvailable}
                                        onClick={() => {
                                            if (isDatePassed || isTimeNotAvailable) {
                                                toast.error("Please select a valid date and time")
                                                return;
                                            }
                                            handleCreatePost()
                                        }}
                                    >
                                        {createPostMutation.isPending && createPostMutation.variables.status === undefined && <Spinner />}
                                        Schedule Post
                                    </Button>}

                                />
                            </ButtonGroup>
                        </div>
                    ) : (
                        <Button size="lg" asChild>
                            <Link href="/settings"> Connect Channel to Post</Link>
                        </Button>
                    )}
                </DialogFooter>

            </DialogContent>
        </Dialog>
    )
}

export default CreatePostDialog
