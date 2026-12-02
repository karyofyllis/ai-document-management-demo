"use client"

import { CloudArrowUpIcon } from "@phosphor-icons/react"
import { useState } from "react"
import { cn } from "@/shared/lib/utils"

export interface IUploadDropAreaProps {
  enabled: boolean
  targetName: string
  className?: string
  children: React.ReactNode
  onFiles: (files: File[]) => void
}

// Drop files anywhere on the list to upload them to the open folder
export function UploadDropArea({
  enabled,
  targetName,
  className,
  children,
  onFiles,
}: IUploadDropAreaProps) {
  const [isDragging, setIsDragging] = useState(false)

  const hasFiles = (e: React.DragEvent) =>
    Array.from(e.dataTransfer.types).includes("Files")

  // Always handled, even when uploads are off: otherwise the browser opens the
  // dropped file and leaves the app
  const handleDragOver = (e: React.DragEvent) => {
    if (!hasFiles(e)) return

    e.preventDefault()

    if (!enabled) {
      e.dataTransfer.dropEffect = "none"
      return
    }

    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    // Ignore leaving into a child element
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    if (!hasFiles(e)) return

    e.preventDefault()
    setIsDragging(false)

    if (enabled) onFiles(Array.from(e.dataTransfer.files))
  }

  return (
    <div
      className={cn("relative", className)}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {children}

      {isDragging && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-lg border-2 border-dashed border-primary bg-primary/5 backdrop-blur-[1px]">
          <div className="flex flex-col items-center gap-2 rounded-lg bg-background px-6 py-4 text-center shadow-lg">
            <CloudArrowUpIcon
              weight="duotone"
              className="size-8 text-primary"
            />
            <p className="text-sm font-medium">
              Drop to upload to{" "}
              <span className="text-primary">{targetName}</span>
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
