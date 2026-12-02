"use client"

import {
  CheckIcon,
  CopyIcon,
  FileTextIcon,
  FileXIcon,
  SparkleIcon,
} from "@phosphor-icons/react"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Avatar, AvatarFallback } from "@/shared/components/ui/avatar"
import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
import { Skeleton } from "@/shared/components/ui/skeleton"
import { AgentActionCard } from "@/ui/ask/components/agent-action-card"
import { CitationButton } from "@/ui/ask/components/citation-button"
import { TAskMessage, TCitation } from "@/ui/ask/data/types"
import { AskPresenter } from "@/ui/ask/lib/ask.presenter"

export interface IAskMessageProps {
  workspaceId: string
  message: TAskMessage
  isStreaming: boolean
  openingDocumentId: string | null
  onOpenCitation: (citation: TCitation) => void
}

export function AskMessage({
  workspaceId,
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
  const actions = AskPresenter.actionsOf(message)
  const activity = isStreaming ? AskPresenter.activityOf(message) : null

  const isOpening = (citation: TCitation) =>
    openingDocumentId === citation.documentId

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(AskPresenter.textOf(message))
      setIsCopied(true)
    } catch {
      toast.error("Could not copy the answer")
    }
  }

  // One timer per copied state, cleared on unmount
  useEffect(() => {
    if (!isCopied) return

    const timeout = setTimeout(() => setIsCopied(false), 2000)

    return () => clearTimeout(timeout)
  }, [isCopied])

  if (message.role === "user") {
    return (
      <div className="ml-auto max-w-[80%] rounded-2xl rounded-br-sm bg-accent px-4 py-2.5 text-sm whitespace-pre-wrap text-accent-foreground">
        {AskPresenter.textOf(message)}
      </div>
    )
  }

  return (
    <div className="flex gap-3">
      <Avatar size="sm" className="mt-0.5">
        <AvatarFallback className="bg-primary text-primary-foreground">
          <SparkleIcon weight="fill" />
        </AvatarFallback>
      </Avatar>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {segments.length === 0 && isStreaming && (
          <div
            className="flex flex-col gap-2 pt-1"
            aria-label={activity?.label ?? "Searching your documents"}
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

        {activity && (
          <p
            className="animate-pulse text-xs text-muted-foreground"
            aria-live="polite"
          >
            {activity.label}...
          </p>
        )}

        {actions.map((action) => (
          <AgentActionCard
            key={action.id}
            workspaceId={workspaceId}
            action={action}
          />
        ))}

        {isStopped && <p className="text-xs text-muted-foreground">Stopped</p>}

        {isInterrupted && (
          <p className="text-xs text-muted-foreground">
            This answer was interrupted. Ask again for a full answer.
          </p>
        )}

        {!isStreaming && sources.length > 0 && (
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Sources
            </span>
            <div className="grid gap-2 sm:grid-cols-2">
              {sources.map((c) => (
                <Button
                  key={c.n}
                  variant="outline"
                  className="h-auto justify-start gap-2.5 rounded-lg bg-card px-3 py-2 text-left"
                  disabled={!c.available || isOpening(c)}
                  onClick={() => onOpenCitation(c)}
                >
                  <span className="flex size-5 shrink-0 items-center justify-center rounded bg-muted text-xs text-muted-foreground tabular-nums">
                    {c.n}
                  </span>
                  {c.available && (
                    <FileTextIcon weight="duotone" className="text-file-doc" />
                  )}
                  {!c.available && <FileXIcon />}
                  <span className="min-w-0 flex-1 truncate">{c.title}</span>
                  {c.page !== null && (
                    <Badge variant="secondary" className="tabular-nums">
                      p. {c.page}
                    </Badge>
                  )}
                </Button>
              ))}
            </div>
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
