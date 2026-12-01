"use client"

import {
  ChatCircleTextIcon,
  PaperPlaneRightIcon,
  StopIcon,
} from "@phosphor-icons/react"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Textarea } from "@/components/ui/textarea"
import { AskMessage } from "@/features/ask/components/ask-message"
import { TCitation } from "@/features/ask/data/types"
import { useAskChat } from "@/features/ask/hooks/use-ask-chat"
import { useOpenCitationMutation } from "@/features/ask/hooks/use-open-citation-mutation"

const MAX_QUESTION_LENGTH = 2000

export interface IAskPanelProps {
  workspaceId: string
}

export function AskPanel({ workspaceId }: IAskPanelProps) {
  const [question, setQuestion] = useState("")
  const endRef = useRef<HTMLDivElement>(null)
  const { messages, inProgress, ask, stop } = useAskChat(workspaceId)
  const openMutation = useOpenCitationMutation(workspaceId)

  const canSend = !inProgress && question.trim().length > 0
  const lastMessageId = messages.at(-1)?.id
  const openingDocumentId = openMutation.isPending
    ? (openMutation.variables?.documentId ?? null)
    : null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSend) return

    ask(question.trim())
    setQuestion("")
  }

  // Enter sends, Shift+Enter adds a new line
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return

    e.preventDefault()
    e.currentTarget.form?.requestSubmit()
  }

  const handleOpenCitation = (citation: TCitation) => {
    openMutation.mutate(citation, {
      onError: (error) => {
        toast.error(error.message)
      },
    })
  }

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" })
  }, [messages])

  return (
    <div className="flex h-[calc(100svh-7.5rem)] flex-col gap-4">
      <ScrollArea className="min-h-0 flex-1">
        {messages.length === 0 && (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ChatCircleTextIcon />
              </EmptyMedia>
              <EmptyTitle>Ask your documents</EmptyTitle>
              <EmptyDescription>
                Answers use only the documents you can access, with numbered
                sources you can open.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}

        <div className="flex flex-col gap-6 pr-3">
          {messages.map((m) => (
            <AskMessage
              key={m.id}
              message={m}
              isStreaming={inProgress && m.id === lastMessageId}
              openingDocumentId={openingDocumentId}
              onOpenCitation={handleOpenCitation}
            />
          ))}
          {inProgress && messages.at(-1)?.role === "user" && (
            <span className="text-sm text-muted-foreground">
              Searching your documents…
            </span>
          )}
          <div ref={endRef} />
        </div>
      </ScrollArea>

      <form className="flex items-end gap-2" onSubmit={handleSubmit}>
        <Textarea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask a question about your documents"
          maxLength={MAX_QUESTION_LENGTH}
          className="max-h-40 min-h-11 resize-none"
          rows={1}
          aria-label="Question"
        />
        {inProgress && (
          <Button type="button" variant="outline" onClick={() => stop()}>
            <StopIcon />
            Stop
          </Button>
        )}
        {!inProgress && (
          <Button type="submit" disabled={!canSend}>
            <PaperPlaneRightIcon />
            Ask
          </Button>
        )}
      </form>
    </div>
  )
}
