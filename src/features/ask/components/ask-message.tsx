"use client"

import { FileTextIcon } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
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
  const segments = AskPresenter.toSegments(message)
  const sources = AskPresenter.citedSources(message)

  const isOpening = (citation: TCitation) =>
    openingDocumentId === citation.documentId

  if (message.role === "user") {
    return (
      <div className="ml-auto max-w-[80%] rounded-lg bg-muted px-3 py-2 text-sm whitespace-pre-wrap">
        {AskPresenter.textOf(message)}
      </div>
    )
  }

  return (
    <div className="flex max-w-[90%] flex-col gap-3">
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
        {isStreaming && segments.length === 0 && (
          <span className="text-muted-foreground">
            Searching your documents…
          </span>
        )}
      </p>

      {!isStreaming && sources.length > 0 && (
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-muted-foreground">
            Sources
          </span>
          {sources.map((c) => (
            <Button
              key={c.n}
              variant="ghost"
              size="sm"
              className="justify-start"
              disabled={isOpening(c)}
              onClick={() => onOpenCitation(c)}
            >
              <FileTextIcon />
              <span className="tabular-nums">[{c.n}]</span>
              <span className="truncate">{c.label}</span>
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}
