"use client"

import {
  ArrowClockwiseIcon,
  ArrowUpIcon,
  NotePencilIcon,
  SparkleIcon,
  StopIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/shared/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/components/ui/empty"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupText,
  InputGroupTextarea,
} from "@/shared/components/ui/input-group"
import { ScrollArea } from "@/shared/components/ui/scroll-area"
import { AskMessage } from "@/ui/ask/components/ask-message"
import { TAskMessage, TCitation } from "@/ui/ask/data/types"
import { useAskChat } from "@/ui/ask/hooks/use-ask-chat"
import { useOpenCitationMutation } from "@/ui/ask/hooks/use-open-citation-mutation"

const MAX_QUESTION_LENGTH = 2000

const EXAMPLE_QUESTIONS = [
  "Summarize the most recent contract",
  "What are the payment terms?",
  "Which documents mention personal data?",
]
const STICK_TO_BOTTOM_PX = 80

// ScrollArea does not expose its viewport, so find it from inside
const viewportOf = (el: HTMLElement | null) =>
  el?.closest<HTMLElement>('[data-slot="scroll-area-viewport"]') ?? null

export interface IAskPanelProps {
  workspaceId: string
  conversationId: string
  initialMessages: TAskMessage[]
}

export function AskPanel({
  workspaceId,
  conversationId,
  initialMessages,
}: IAskPanelProps) {
  const router = useRouter()
  const [question, setQuestion] = useState("")
  const endRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const isPinnedRef = useRef(true)
  const { messages, inProgress, errorMessage, ask, retry, stop } = useAskChat(
    workspaceId,
    conversationId,
    initialMessages
  )
  const openMutation = useOpenCitationMutation(workspaceId)

  const canSend = !inProgress && question.trim().length > 0
  const hasMessages = messages.length > 0
  const lastMessage = messages.at(-1)
  const isWaiting = inProgress && lastMessage?.role === "user"
  const openingDocumentId = openMutation.isPending
    ? (openMutation.variables?.documentId ?? null)
    : null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSend) return

    // A new chat gets its own URL without remounting, so the stream keeps going
    if (!hasMessages) {
      window.history.replaceState(
        null,
        "",
        `/w/${workspaceId}/ask/${conversationId}`
      )
    }

    isPinnedRef.current = true
    ask(question.trim())
    setQuestion("")
  }

  // Enter sends, Shift+Enter adds a new line
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return

    e.preventDefault()
    e.currentTarget.form?.requestSubmit()
  }

  const handleExample = (example: string) => {
    setQuestion(example)
    textareaRef.current?.focus()
  }

  const handleNewChat = () => {
    router.push(`/w/${workspaceId}/ask`)
  }

  const handleOpenCitation = (citation: TCitation) => {
    openMutation.mutate(citation, {
      onError: (error) => {
        toast.error(error.message)
      },
    })
  }

  // Follow the answer only while the user is at the bottom
  useEffect(() => {
    const viewport = viewportOf(endRef.current)
    if (!viewport) return

    const handleScroll = () => {
      const distance =
        viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight

      isPinnedRef.current = distance < STICK_TO_BOTTOM_PX
    }

    viewport.addEventListener("scroll", handleScroll, { passive: true })

    return () => viewport.removeEventListener("scroll", handleScroll)
  }, [])

  useEffect(() => {
    const viewport = viewportOf(endRef.current)
    if (!viewport || !isPinnedRef.current) return

    viewport.scrollTop = viewport.scrollHeight
  }, [messages, isWaiting, errorMessage])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <ScrollArea className="min-h-0 flex-1">
        {!hasMessages && (
          <Empty className="h-full">
            <EmptyHeader className="max-w-md">
              <EmptyMedia
                variant="icon"
                className="size-12 rounded-xl bg-primary text-primary-foreground"
              >
                <SparkleIcon weight="fill" className="size-6" />
              </EmptyMedia>
              <EmptyTitle className="text-xl">
                Ask anything about your documents
              </EmptyTitle>
              <EmptyDescription>
                Answers use only the documents you can access, with numbered
                sources you can open.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent className="max-w-xl flex-row flex-wrap justify-center">
              {EXAMPLE_QUESTIONS.map((example) => (
                <Button
                  key={example}
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  onClick={() => handleExample(example)}
                >
                  {example}
                </Button>
              ))}
            </EmptyContent>
          </Empty>
        )}

        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 pr-3">
          {messages.map((m) => (
            <AskMessage
              key={m.id}
              workspaceId={workspaceId}
              message={m}
              isStreaming={inProgress && m.id === lastMessage?.id}
              openingDocumentId={openingDocumentId}
              onOpenCitation={handleOpenCitation}
            />
          ))}

          {isWaiting && (
            <AskMessage
              workspaceId={workspaceId}
              message={{ id: "pending", role: "assistant", parts: [] }}
              isStreaming
              openingDocumentId={null}
              onOpenCitation={handleOpenCitation}
            />
          )}

          {errorMessage && !inProgress && (
            <div className="flex items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm">
              <WarningCircleIcon className="size-4 shrink-0 text-destructive" />
              <span className="flex-1">{errorMessage}</span>
              <Button variant="outline" size="sm" onClick={retry}>
                <ArrowClockwiseIcon />
                Retry
              </Button>
            </div>
          )}

          <div ref={endRef} />
        </div>
      </ScrollArea>

      <form className="mx-auto w-full max-w-3xl" onSubmit={handleSubmit}>
        <InputGroup className="rounded-2xl bg-card shadow-lg has-[textarea:focus-visible]:shadow-xl">
          <InputGroupTextarea
            ref={textareaRef}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question about your documents"
            maxLength={MAX_QUESTION_LENGTH}
            className="max-h-40 min-h-12"
            rows={1}
            autoFocus
            aria-label="Question"
          />
          <InputGroupAddon align="block-end">
            <InputGroupText className="text-xs">
              Enter to send, Shift+Enter for a new line
            </InputGroupText>
            <div className="ml-auto flex items-center gap-1">
              {hasMessages && (
                <InputGroupButton
                  size="xs"
                  onClick={handleNewChat}
                  disabled={inProgress}
                >
                  <NotePencilIcon />
                  New chat
                </InputGroupButton>
              )}
              {inProgress && (
                <InputGroupButton
                  variant="secondary"
                  size="icon-sm"
                  className="rounded-full"
                  aria-label="Stop"
                  onClick={() => stop()}
                >
                  <StopIcon weight="fill" />
                </InputGroupButton>
              )}
              {!inProgress && (
                <InputGroupButton
                  type="submit"
                  variant="default"
                  size="icon-sm"
                  className="rounded-full"
                  aria-label="Ask"
                  disabled={!canSend}
                >
                  <ArrowUpIcon weight="bold" />
                </InputGroupButton>
              )}
            </div>
          </InputGroupAddon>
        </InputGroup>
      </form>
    </div>
  )
}
