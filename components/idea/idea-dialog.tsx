import { useEffect, useState } from "react"
import { Shapes } from "lucide-react"
import { cn } from "@/lib/utils"
import { ImageObject } from "@/types/post.type"
import { IdeaType } from "@/types/idea.type"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select"
import { Input } from "../ui/input"
import { Button } from "../ui/button"
import { Spinner } from "../ui/spinner"
import ContentTextarea from "../content-textarea"
import { AIAssistant } from "../schedule/ai-assitant"
import { Textarea } from "../ui/textarea"


type IdeaDialogProps = {
    open: boolean
    onOpenChange: (open: boolean) => void
    idea?: IdeaType
    selectedColumnId: string
    isSaving?: boolean
    onSave: (idea: IdeaType) => void
    columns?: { id: string; title: string }[]
}

const IdeaDialog = ({
    open,
    onOpenChange,
    idea,
    selectedColumnId,
    isSaving,
    columns,
    onSave,
}: IdeaDialogProps) => {
    const isEdit = !!idea?.id;
    const [title, setTitle] = useState(idea?.title ?? "")
    const [description, setDescription] = useState(idea?.description ?? "")
    const [images, setImages] = useState<ImageObject[]>(idea?.images ?? [])
    const [selectedColumn, setSelectedColumn] = useState(idea?.columnId ?? selectedColumnId)
    const [showAI, setShowAI] = useState<boolean>(false)

    useEffect(() => {
        setTitle(idea?.title ?? "")
        setDescription(idea?.description ?? "")
        setImages(idea?.images ?? [])
        setSelectedColumn(idea?.columnId ?? selectedColumnId);
        setShowAI(false)
    }, [idea, selectedColumnId])


    const handleSave = () => {
        onSave({
            id: idea?.id,
            title: title,
            description,
            images,
            columnId: selectedColumn,
            sortOrder: idea?.sortOrder
        })
    }

    const handleOpenChange = (open: boolean) => {
        onOpenChange(open)
    }


    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent
                className={cn(
                    "w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] sm:max-w-[580px] flex max-h-[92dvh] gap-0 overflow-hidden p-0",
                    showAI && "lg:max-w-[920px]"
                )}
            >
                <div className="flex flex-col lg:flex-row min-h-0 flex-1 overflow-y-auto lg:overflow-hidden">
                    <div className="flex min-w-0 flex-1 flex-col">
                        <DialogHeader className="shrink-0 flex flex-row items-center justify-between gap-2 px-4 py-3 pr-11 sm:px-5 border-b">
                            <DialogTitle className="text-base font-semibold">
                                {isEdit ? "Edit Idea" : "Create Idea"}
                            </DialogTitle>
                            <div>
                                <Select value={selectedColumn}
                                    onValueChange={setSelectedColumn}>
                                    <SelectTrigger className="min-w-[100px] 
            max-w-[135px] gap-1! mr-5 text-sm">
                                        <Shapes />
                                        <SelectValue placeholder="Select column" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {columns?.map((column) => (
                                            <SelectItem key={column.id} value={column.id}>
                                                {column.title}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </DialogHeader>

                        <div className="flex min-h-0 flex-1 flex-col gap-px overflow-y-auto px-5 py-2">

                            <Textarea
                                value={title}
                                placeholder="Give your idea a title"
                                onChange={(e) => setTitle(e.target.value)}
                                rows={2}
                                className="w-full min-w-0 border-0 px-0 text-xl! font-semibold
          shadow-none placeholder:font-semibold bg-transparent! resize-none! whitespace-pre-wrap wrap-break-word
          overflow-wrap-anywhere overflow-hidden
          focus-visible:ring-0"
                            />

                            <ContentTextarea
                                value={description}
                                onChange={setDescription}
                                placeholder="Everything begins with an idea"
                                images={images}
                                onImagesChange={setImages}
                                showAIAssistant={true}
                                onAIAssistantClick={() => setShowAI((value) => !value)}
                            />
                        </div>

                        <div className="shrink-0 flex items-center justify-end gap-2 border-t border-border px-5 py-3">
                            <Button
                                size="lg"
                                disabled={isSaving || !title.trim()}
                                onClick={handleSave}
                            >
                                {isSaving && <Spinner />}
                                Save Idea</Button>
                        </div>
                    </div>


                    {showAI && (
                        <div className="w-full lg:w-[340px] shrink-0 border-t lg:border-t-0 lg:border-l border-border bg-muted/30 lg:overflow-y-auto scrollbar-thin">
                            <div className="p-4">
                                <AIAssistant
                                    content={`${title}\n\n${description}`}
                                    onGenerate={(content: string) => {
                                        setDescription(content)
                                    }}
                                />
                            </div>
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    )
}

export default IdeaDialog
