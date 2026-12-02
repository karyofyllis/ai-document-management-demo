"use client"

import {
  CaretDownIcon,
  CaretUpIcon,
  CheckCircleIcon,
  CircleNotchIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react"
import { useState } from "react"
import { Button } from "@/shared/components/ui/button"
import { Progress } from "@/shared/components/ui/progress"
import { TUploadItem } from "@/ui/documents/data/types"
import { cn } from "@/shared/lib/utils"

const STATUS_TEXT = {
  waiting: "Waiting...",
  hashing: "Preparing...",
  uploading: "Uploading...",
  done: "Uploaded",
  error: "Failed",
}

export interface IUploadTrayProps {
  items: TUploadItem[]
  hasFinished: boolean
  onClearFinished: () => void
}

export function UploadTray({
  items,
  hasFinished,
  onClearFinished,
}: IUploadTrayProps) {
  const [isCollapsed, setIsCollapsed] = useState(false)

  const activeCount = items.filter(
    (i) =>
      i.status === "waiting" ||
      i.status === "hashing" ||
      i.status === "uploading"
  ).length
  const title =
    activeCount > 0
      ? `Uploading ${activeCount} ${activeCount === 1 ? "file" : "files"}`
      : "Uploads complete"

  if (items.length === 0) return null

  return (
    <section
      aria-label="Uploads"
      className="fixed right-4 bottom-4 z-40 flex w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-xl"
    >
      <header className="flex items-center gap-2 bg-muted/60 px-4 py-2.5">
        <span className="flex-1 text-sm font-semibold">{title}</span>
        {hasFinished && activeCount === 0 && (
          <Button variant="ghost" size="sm" onClick={onClearFinished}>
            Close
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={isCollapsed ? "Show uploads" : "Hide uploads"}
          aria-expanded={!isCollapsed}
          onClick={() => setIsCollapsed((c) => !c)}
        >
          {isCollapsed && <CaretUpIcon />}
          {!isCollapsed && <CaretDownIcon />}
        </Button>
      </header>

      {!isCollapsed && (
        <ul className="flex max-h-72 flex-col divide-y overflow-y-auto">
          {items.map((item) => (
            <li key={item.id} className="flex flex-col gap-1.5 px-4 py-3">
              <div className="flex items-center gap-2 text-sm">
                {item.status === "done" && (
                  <CheckCircleIcon
                    weight="fill"
                    className="size-4 shrink-0 text-primary"
                  />
                )}
                {item.status === "error" && (
                  <WarningCircleIcon
                    weight="fill"
                    className="size-4 shrink-0 text-destructive"
                  />
                )}
                {item.status === "waiting" && (
                  <CircleNotchIcon className="size-4 shrink-0 text-muted-foreground" />
                )}
                {(item.status === "hashing" || item.status === "uploading") && (
                  <CircleNotchIcon className="size-4 shrink-0 animate-spin text-muted-foreground" />
                )}
                <span className="flex-1 truncate font-medium">{item.name}</span>
                <span
                  className={cn(
                    "shrink-0 text-xs text-muted-foreground",
                    item.status === "error" && "text-destructive"
                  )}
                >
                  {item.error ?? STATUS_TEXT[item.status]}
                </span>
              </div>
              {item.status === "uploading" && (
                <Progress value={item.progress} className="h-1" />
              )}
            </li>
          ))}
        </ul>
      )}

      {!isCollapsed && hasFinished && activeCount > 0 && (
        <Button
          variant="ghost"
          size="sm"
          className="m-1 self-end"
          onClick={onClearFinished}
        >
          Clear finished
        </Button>
      )}
    </section>
  )
}
