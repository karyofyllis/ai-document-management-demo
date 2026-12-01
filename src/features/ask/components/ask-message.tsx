"use client"

import {
  CheckIcon,
  CopyIcon,
  FileTextIcon,
  FileXIcon,
  SparkleIcon,
} from "@phosphor-icons/react"
import { useState } from "react"
import { toast } from "sonner"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { CitationButton } from "@/features/ask/components/citation-button"
import { TAskMessage, TCitation } from "@/features/ask/data/types"
import { AskPresenter } from "@/features/ask/lib/ask.presenter"

export interface IAskMessageProps {
  message: TAskMessage
  isStreaming: boolean
  openingDocumentId: string | null
  onOpenCitation: (citation: TCitation) => void
}

export function AskMessage({
  message,
  isStreaming,
  openingDocumentId,
  onOpenCitation,
}: IAskMessageProps) {
  const [isCopied, setIsCopied] = useState(false)

  const segments = AskPresenter.toSegments(message)
  const sources = AskPresenter.citedSources(message)
  const isNotFound = !isStreaming && AskPresenter.isNotFound(message)
  const isStopped = !isStreaming && AskPresenter.isStopped(message)
  const isInterrupted = !isStreaming && AskPresenter.isInterrupted(message)

  const isOpening = (citation: TCitation) =>
    openingDocumentId === citation.documentId

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(AskPresenter.textOf(message))
      setIsCopied(true)
      setTimeout(() => setIsCopied(false), 2000)
    } catch {
      toast.error("Could not copy the answer")
    }
  }

  if (message.role === "user") {
    return (
      <div className="ml-auto max-w-[80%] rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-sm whitespace-pre-wrap text-primary-foreground">
        {AskPresenter.textOf(message)}
      </div>
    )
  }

  return (
    <div className="flex gap-3">
      <Avatar size="sm" className="mt-0.5">
        <AvatarFallback>
          <SparkleIcon weight="fill" />
        </AvatarFallback>
      </Avatar>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {segments.length === 0 && isStreaming && (
          <div
            className="flex flex-col gap-2 pt-1"
            aria-label="Searching your documents"
          >
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-4 w-3/5" />
          </div>
        )}

        {isNotFound && (
          <div className="flex flex-col gap-1 text-sm">
            <p>{AskPresenter.textOf(message)}</p>
            <p className="text-muted-foreground">
              Try other words, or ask a teammate to share the document with you.
            </p>
          </div>
        )}

        {segments.length > 0 && !isNotFound && (
          <p className="text-sm leading-relaxed whitespace-pre-wrap">
            {segments.map((s, index) =>
              s.type === "text" ? (
                <span key={index}>{s.text}</span>
              ) : (
                <CitationButton
                  key={index}
                  n={s.n}
                  citation={s.citation}
                  disabled={!!s.citation && isOpening(s.citation)}
                  onOpen={onOpenCitation}
                />
              )
            )}
          </p>
        )}

        {isStopped && <p className="text-xs text-muted-foreground">Stopped</p>}

        {isInterrupted && (
          <p className="text-xs text-muted-foreground">
            This answer was interrupted. Ask again for a full answer.
          </p>
        )}

        {!isStreaming && sources.length > 0 && (
          <div className="flex flex-col gap-1 rounded-lg border p-1">
            <span className="px-2 pt-1 text-xs font-medium text-muted-foreground">
              Sources
            </span>
            {sources.map((c) => (
              <Button
                key={c.n}
                variant="ghost"
                size="sm"
                className="justify-start"
                disabled={!c.available || isOpening(c)}
                onClick={() => onOpenCitation(c)}
              >
                <span className="w-5 text-muted-foreground tabular-nums">
                  {c.n}
                </span>
                {c.available && <FileTextIcon />}
                {!c.available && <FileXIcon />}
                <span className="truncate">{c.title}</span>
                {c.page !== null && (
                  <Badge variant="secondary" className="ml-auto tabular-nums">
                    p. {c.page}
                  </Badge>
                )}
              </Button>
            ))}
          </div>
        )}

        {!isStreaming && segments.length > 0 && (
          <div className="-ml-2 flex">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Copy answer"
              onClick={handleCopy}
            >
              {isCopied && <CheckIcon />}
              {!isCopied && <CopyIcon />}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
