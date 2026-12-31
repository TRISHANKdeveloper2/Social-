"use client"

import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { MoreHorizontal, Plus } from "lucide-react"
import {
    DragDropContext,
    Droppable,
    Draggable,
    DropResult,
} from "@hello-pangea/dnd"
import { toast } from "sonner"
import { Button } from "../ui/button"
import { Skeleton } from "../ui/skeleton"
import { ImageObject } from "@/types/post.type"
import { Badge } from "../ui/badge"
import { cn } from "@/lib/utils"
import { Card, CardContent, CardHeader } from "../ui/card"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../ui/dropdown-menu"
import IdeaDialog from "./idea-dialog"
import { IdeaType } from "@/types/idea.type"
import { GenerateIdeasPopover } from "./generate-ideas-popover"

type Column = {
    id: string
    title: string
    ideas: IdeaType[]
}

const IdeaKanban = () => {
    const queryClient = useQueryClient()
    const [columns, setColumns] = useState<Column[]>([])
    const [showIdeaDialog, setShowIdeaDialog] = useState<boolean>(false)
    const [selectedIdea, setSelectedIdea] = useState<IdeaType | null>(null)
    const [selectedColumnId, setSelectedColumnId] = useState<string>("")

    const { data: ideaData, isPending } = useQuery({
        queryKey: ["ideas"],
        queryFn: async () => {
            const res = await fetch("/api/idea")
            if (!res.ok) throw new Error("Failed to fetch ideas")
            return res.json()
        },
    })

    useEffect(() => {
        if (ideaData?.groups) {
            setColumns(ideaData.groups)
        }
    }, [ideaData])

    const saveIdeaMutation = useMutation({
        mutationFn: async (idea: IdeaType) => {
            const response = await fetch("/api/idea", {
                method: "POST",
                keepalive: true,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    id: idea.id,
                    title: idea.title,
                    description: idea.description,
                    groupId: idea.columnId,
                    images: idea.images,
                    sortOrder: idea.sortOrder
                })
            })
            if (!response.ok) throw new Error("Failed to save idea");
            return response.json()
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["ideas"] })
        },
        onError: (error) => {
            console.error("Failed to save idea:", error)
            toast.error("Faild to save idea")
        }
    })

    const deleteIdeaMutation = useMutation({
        mutationFn: async (id: string) => {
            const res = await fetch(`/api/idea/${id}`, {
                method: "DELETE",
            })
            if (!res.ok) throw new Error("Failed to delete idea")
            return res.json()
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["ideas"] })
        },
        onError: (error) => {
            console.error("Failed to delete idea", error);
            toast.error("Failed to delete idea")
        }
    })


    const handleDragEnd = (result: DropResult) => {
        const { source, destination } = result;
        if (!destination) return;
        if (source.droppableId === destination.droppableId && source.index === destination.index) {
            return;
        }

        const sourceColumn = columns.find(col => col.id === source.droppableId);
        const destinationColumn = columns.find(col => col.id === destination.droppableId);

        if (!sourceColumn || !destinationColumn) return;
        if (source.droppableId === destination.droppableId) {
            const newIdeas = [...sourceColumn.ideas]

            const [movedIdea] = newIdeas.splice(source.index, 1)
            movedIdea.sortOrder = destination.index;
            newIdeas.splice(destination.index, 0, movedIdea)

            const newColumns = columns.map(col =>
                col.id === sourceColumn.id ? { ...col, ideas: newIdeas } : col
            )
            setColumns(newColumns)

            saveIdeaMutation.mutate({
                ...movedIdea,
                sortOrder: destination.index
            })
        } else {
            const sourceIdeas = [...sourceColumn.ideas];
            const destIdeas = [...destinationColumn.ideas];

            const [movedIdea] = sourceIdeas.splice(source.index, 1)

            movedIdea.sortOrder = destination.index;
            movedIdea.columnId = destination.droppableId;

            destIdeas.splice(destination.index, 0, movedIdea)

            const newColumns = columns.map(col => {
                if (col.id === sourceColumn.id) {
                    return { ...col, ideas: sourceIdeas }
                }
                if (col.id === destinationColumn.id) {
                    return { ...col, ideas: destIdeas }
                }
                return col
            })

            setColumns(newColumns)

            saveIdeaMutation.mutate({
                ...movedIdea,
                columnId: destination.droppableId,
                sortOrder: destination.index
            })
        }
    }

    const handleAddIdea = (columnId: string) => {
        setSelectedIdea(null)
        setSelectedColumnId(columnId)
        setShowIdeaDialog(true)
    }

    const handleEditIdea = (idea: IdeaType, columnId: string) => {
        setSelectedIdea(idea)
        setSelectedColumnId(columnId)
        setShowIdeaDialog(true)
    }

    const handleSaveIdea = (idea: IdeaType) => {
        if (idea.id) {
            const newColumns = columns.map((col) => ({
                ...col,
                ideas: col.ideas.map((ideaCol) => (ideaCol.id === idea.id) ? {
                    ...ideaCol,
                    ...idea
                } : ideaCol)
            }))
            setColumns(newColumns)
        } else {
            const newIdea = { ...idea, id: `temp-${Date.now()}` }
            const newColumn = columns.map((col) =>
                col.id === idea.columnId ? {
                    ...col,
                    ideas: [newIdea, ...col.ideas]
                }
                    : col
            )
            setColumns(newColumn)
        }
        console.log(idea,"idea")
        saveIdeaMutation.mutate(idea, {
            onSuccess: () => {
                setSelectedIdea(null);
                setShowIdeaDialog(false)
            }
        })
    }

    const handleDeleteIdea = (columnId: string, ideaId: string) => {
        if (!ideaId) return;
        const newColumns = columns.map((col) =>
            col.id === columnId
                ? {
                    ...col,
                    ideas: col.ideas.filter((idea) => idea.id !== ideaId)
                }
                : col
        )
        setColumns(newColumns)

        if (!ideaId.startsWith('temp-')) {
            deleteIdeaMutation.mutate(ideaId)
        }
    }

    const handleGeneratedIdea = (title: string, description: string) => {
        const targetColumnId = columns[0]?.id;
        if (!targetColumnId) return;

        const newIdea: IdeaType = {
            id: `temp-${Date.now()}`,
            title,
            description,
            columnId: targetColumnId,
        };

        const newColumns = columns.map((col) =>
            col.id === targetColumnId
                ? {
                    ...col,
                    ideas: [newIdea, ...col.ideas]
                }
                : col
        )
        setColumns(newColumns);
        saveIdeaMutation.mutate({
            title: title,
            description: description,
            columnId: targetColumnId,
            sortOrder: 0
        });
    }

    return (
        <>
            <div className="flex flex-col min-w-0">
                <header className="flex flex-col gap-3 border-b border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div>
                        <h2 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                            Ideas Board
                        </h2>
                        <p className="text-xs text-muted-foreground sm:text-sm">
                            Capture, organize, and drag your content ideas across stages.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <GenerateIdeasPopover onGenerated={handleGeneratedIdea} />
                        <Button
                            size="sm"
                            className="gap-1.5"
                            onClick={() => handleAddIdea(columns[0]?.id ?? "")}
                        >
                            <Plus className="h-4 w-4" />
                            <span>New Idea</span>
                        </Button>
                    </div>
                </header>

                <div className="px-4 py-4 sm:px-6 sm:py-5">
                    {isPending ? (
                        <div className="flex gap-4 overflow-x-auto scrollbar-thin pb-4">
                            {[1, 2, 3, 4].map((i) => (
                                <div
                                    key={i}
                                    className="shrink-0 w-[82vw] max-w-[290px] sm:w-[290px] flex flex-col rounded-xl bg-muted/40 border border-border p-3"
                                >
                                    <div className="flex items-center justify-between pb-3">
                                        <Skeleton className="h-5 w-24" />
                                        <Skeleton className="h-5 w-6 rounded-full" />
                                    </div>
                                    <div className="space-y-3">
                                        <Skeleton className="h-[100px] w-full rounded-lg" />
                                        <Skeleton className="h-[120px] w-full rounded-lg" />
                                        <Skeleton className="h-[80px] w-full rounded-lg" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="overflow-x-auto scrollbar-thin pb-4 snap-x snap-mandatory sm:snap-none">
                            <DragDropContext onDragEnd={handleDragEnd}>
                                <div className="flex gap-4 items-start min-h-[calc(100vh-220px)]">
                                    {columns?.map((column, colIdx) => {
                                        const dotColors = [
                                            "bg-slate-400",
                                            "bg-primary",
                                            "bg-amber-500",
                                            "bg-emerald-500",
                                        ];
                                        const dotColor = dotColors[colIdx % dotColors.length];
                                        return (
                                            <div
                                                key={column.id}
                                                className="shrink-0 w-[82vw] max-w-[300px] sm:w-[295px] snap-start flex flex-col max-h-[calc(100vh-210px)] rounded-xl bg-muted/40 border border-border p-2.5"
                                            >
                                                <div className="flex items-center justify-between px-2 pt-1.5 pb-2.5">
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <span className={cn("size-2 rounded-full shrink-0", dotColor)} />
                                                        <h3 className="font-semibold text-sm truncate text-foreground">
                                                            {column.title}
                                                        </h3>
                                                        <Badge variant="secondary" className="text-[10px] font-mono px-1.5 h-5">
                                                            {column.ideas.length}
                                                        </Badge>
                                                    </div>
                                                    <Button
                                                        size="icon"
                                                        variant="ghost"
                                                        className="size-7 shrink-0"
                                                        onClick={() => handleAddIdea(column.id)}
                                                    >
                                                        <Plus className="w-4 h-4" />
                                                    </Button>
                                                </div>

                                                <Droppable droppableId={column.id}>
                                                    {(provided, snapshot) => (
                                                        <div
                                                            ref={provided.innerRef}
                                                            {...provided.droppableProps}
                                                            className={cn(
                                                                "flex-1 overflow-y-auto overflow-x-hidden scrollbar-thin p-1 transition-colors min-h-[120px] rounded-lg",
                                                                snapshot.isDraggingOver
                                                                    ? "bg-primary/10 ring-1 ring-dashed ring-primary"
                                                                    : "bg-transparent"
                                                            )}
                                                        >
                                                            <div className="space-y-2.5">
                                                                {column?.ideas.map((idea, index) => (
                                                                    <Draggable
                                                                        key={idea.id || `idea-${index}`}
                                                                        draggableId={idea.id || `idea-${index}`}
                                                                        index={index}
                                                                    >
                                                                        {(provided, snapshot) => (
                                                                            <Card
                                                                                ref={provided.innerRef}
                                                                                {...provided.draggableProps}
                                                                                {...provided.dragHandleProps}
                                                                                className={cn(
                                                                                    "group cursor-pointer shadow-xs rounded-lg border-border/90 py-3 gap-0 active:cursor-grabbing transition-all hover:border-foreground/20",
                                                                                    snapshot.isDragging &&
                                                                                        "scale-[1.02] rotate-1 shadow-lg ring-1 ring-primary/30"
                                                                                )}
                                                                                onClick={() => handleEditIdea(idea, column.id)}
                                                                            >
                                                                                <CardContent className="px-3.5 py-0">
                                                                                    {idea.images && idea.images?.length > 0 && (
                                                                                        <div className="grid grid-cols-3 gap-1.5 mb-2.5">
                                                                                            {idea.images.slice(0, 3).map((image, i) => (
                                                                                                <img
                                                                                                    key={i}
                                                                                                    src={image.url}
                                                                                                    alt={idea.title}
                                                                                                    className="w-full h-14 rounded-md object-cover border border-border"
                                                                                                />
                                                                                            ))}
                                                                                        </div>
                                                                                    )}
                                                                                    <CardHeader className="mb-1 p-0">
                                                                                        <div className="flex items-start justify-between gap-2">
                                                                                            <h4 className="font-medium text-sm leading-snug text-foreground break-words">
                                                                                                {idea.title}
                                                                                            </h4>
                                                                                            <DropdownMenu>
                                                                                                <DropdownMenuTrigger asChild>
                                                                                                    <Button
                                                                                                        size="icon"
                                                                                                        variant="ghost"
                                                                                                        className="h-6 w-6 shrink-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                                                                                                        onClick={(e) => e.stopPropagation()}
                                                                                                    >
                                                                                                        <MoreHorizontal className="h-3.5 w-3.5" />
                                                                                                    </Button>
                                                                                                </DropdownMenuTrigger>
                                                                                                <DropdownMenuContent align="end">
                                                                                                    <DropdownMenuItem
                                                                                                        onSelect={(e) => {
                                                                                                            e.stopPropagation();
                                                                                                            handleEditIdea(idea, column.id);
                                                                                                        }}
                                                                                                    >
                                                                                                        Edit
                                                                                                    </DropdownMenuItem>
                                                                                                    <DropdownMenuItem
                                                                                                        className="text-destructive"
                                                                                                        disabled={deleteIdeaMutation.isPending}
                                                                                                        onSelect={(e) => {
                                                                                                            e.stopPropagation();
                                                                                                            handleDeleteIdea(column.id, idea.id || "");
                                                                                                        }}
                                                                                                    >
                                                                                                        Delete
                                                                                                    </DropdownMenuItem>
                                                                                                </DropdownMenuContent>
                                                                                            </DropdownMenu>
                                                                                        </div>
                                                                                    </CardHeader>

                                                                                    {idea.description && (
                                                                                        <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2 break-words">
                                                                                            {idea.description}
                                                                                        </p>
                                                                                    )}
                                                                                </CardContent>
                                                                            </Card>
                                                                        )}
                                                                    </Draggable>
                                                                ))}
                                                            </div>

                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => handleAddIdea(column.id)}
                                                                className="w-full justify-start text-muted-foreground hover:text-foreground h-9 mt-2.5"
                                                            >
                                                                <Plus className="h-3.5 w-3.5 mr-1" />
                                                                Add idea
                                                            </Button>

                                                            {provided.placeholder}
                                                        </div>
                                                    )}
                                                </Droppable>
                                            </div>
                                        );
                                    })}
                                </div>
                            </DragDropContext>
                        </div>
                    )}
                </div>
            </div>

            <IdeaDialog
                open={showIdeaDialog}
                onOpenChange={(open) => {
                    setShowIdeaDialog(open)
                }}
                idea={selectedIdea ?? undefined}
                isSaving={saveIdeaMutation.isPending}
                selectedColumnId={selectedColumnId || columns[0]?.id || ""}
                columns={columns?.map((col) => ({
                    id: col.id,
                    title: col.title
                }))}
                onSave={handleSaveIdea}
            />
        </>
    )
}

export default IdeaKanban