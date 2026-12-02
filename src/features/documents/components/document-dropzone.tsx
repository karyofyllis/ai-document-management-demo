"use client"

import { CloudArrowUpIcon } from "@phosphor-icons/react"
import { useRef, useState } from "react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Progress } from "@/components/ui/progress"
import { useDocumentUploads } from "@/features/documents/hooks/use-document-uploads"
import { DocumentPresenter } from "@/features/documents/lib/document.presenter"
import { UPLOAD_ACCEPT } from "@/features/documents/lib/file-upload"

const STATUS_TEXT = {
  hashing: "Preparing...",
  uploading: "Uploading...",
  done: "Uploaded",
  error: "Failed",
}

export interface IDocumentDropzoneProps {
  workspaceId: string
  // null = workspace root
  folderId: string | null
  maxBytes: number
}

export function DocumentDropzone({
  workspaceId,
  folderId,
  maxBytes,
}: IDocumentDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const { items, hasFinished, handleFiles, handleClearFinished } =
    useDocumentUploads(workspaceId, folderId, maxBytes)

  const maxSizeLabel = DocumentPresenter.formatSize(maxBytes)

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    // Ignore leaving into a child element
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    handleFiles(Array.from(e.dataTransfer.files))
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleFiles(Array.from(e.target.files ?? []))
    e.target.value = ""
  }

  return (
    <div className="flex flex-col gap-3">
      <Empty
        className={cn(
          "border p-8 transition-colors",
          isDragging && "border-primary bg-muted/50"
        )}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <CloudArrowUpIcon />
          </EmptyMedia>
          <EmptyTitle>Drop files to upload</EmptyTitle>
          <EmptyDescription>
            PDF, Word or images, up to {maxSizeLabel} each.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" onClick={() => inputRef.current?.click()}>
            Choose files
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept={UPLOAD_ACCEPT}
            multiple
            hidden
            onChange={handleInputChange}
          />
        </EmptyContent>
      </Empty>

      {items.length > 0 && (
        <div className="flex flex-col gap-3">
          {items.map((item) => (
            <div key={item.id} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-4 text-sm">
                <span className="truncate font-medium">{item.name}</span>
                <span
                  className={cn(
                    "shrink-0 text-muted-foreground",
                    item.status === "error" && "text-destructive"
                  )}
                >
                  {item.error ?? STATUS_TEXT[item.status]}
                </span>
              </div>
              <Progress value={item.progress} />
            </div>
          ))}

          {hasFinished && (
            <Button
              variant="ghost"
              size="sm"
              className="self-end"
              onClick={handleClearFinished}
            >
              Clear finished
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
