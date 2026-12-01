import {
  IConversation,
  IConversationTurnView,
  IConversationView,
  TStoredCitation,
} from "@/domain/ask/entities/conversation.entity"
import { ICitation } from "@/domain/ask/entities/source.entity"
import { NOT_FOUND_ANSWER } from "@/domain/ask/lib/build-prompt"
import {
  TAnswerSegment,
  TAskMessage,
  TCitation,
  TConversation,
  TConversationItem,
} from "@/features/ask/data/types"

const CITATION_PATTERN = /\[(\d+)\]/g

const toCitation = (citation: ICitation): TCitation => ({
  n: citation.n,
  documentId: citation.documentId,
  title: citation.title,
  page: citation.page,
  label:
    citation.page === null
      ? citation.title
      : `${citation.title} · p. ${citation.page}`,
  available: true,
})

const UNAVAILABLE_LABEL = "Source no longer available"

const toStoredCitation = (citation: TStoredCitation): TCitation =>
  citation.available
    ? toCitation(citation)
    : {
        n: citation.n,
        documentId: "",
        title: UNAVAILABLE_LABEL,
        page: null,
        label: UNAVAILABLE_LABEL,
        available: false,
      }

// One saved turn becomes the question and answer messages useChat expects.
// The question keeps its client id so a retry overwrites the same turn
const toMessages = (turn: IConversationTurnView): TAskMessage[] => [
  {
    id: turn.clientMessageId,
    role: "user",
    parts: [{ type: "text", text: turn.question }],
  },
  {
    id: `${turn.id}-answer`,
    role: "assistant",
    metadata: { status: turn.status },
    parts: [
      {
        type: "data-citations",
        id: "citations",
        data: turn.citations.map(toStoredCitation),
      },
      { type: "text", text: turn.answer },
    ],
  },
]

const toConversation = (conversation: IConversationView): TConversation => ({
  id: conversation.id,
  title: conversation.title,
  messages: conversation.turns.flatMap(toMessages),
})

const toConversationItem = (
  conversation: IConversation
): TConversationItem => ({
  id: conversation.id,
  title: conversation.title,
  href: `/w/${conversation.workspaceId}/ask/${conversation.id}`,
})

const textOf = (message: TAskMessage) =>
  message.parts.map((p) => (p.type === "text" ? p.text : "")).join("")

const citationsOf = (message: TAskMessage) =>
  message.parts.find((p) => p.type === "data-citations")?.data ?? []

// "Paid leave is 25 days [1][2]." → text, citation 1, citation 2, text
const toSegments = (message: TAskMessage): TAnswerSegment[] => {
  const text = textOf(message)
  const citations = citationsOf(message)
  const segments: TAnswerSegment[] = []
  let lastIndex = 0

  for (const match of text.matchAll(CITATION_PATTERN)) {
    const n = Number(match[1])

    if (match.index > lastIndex) {
      segments.push({ type: "text", text: text.slice(lastIndex, match.index) })
    }
    segments.push({
      type: "citation",
      n,
      citation: citations.find((c) => c.n === n) ?? null,
    })
    lastIndex = match.index + match[0].length
  }

  if (lastIndex < text.length) {
    segments.push({ type: "text", text: text.slice(lastIndex) })
  }

  return segments
}

// Only the sources the answer actually cites, in source order
const citedSources = (message: TAskMessage): TCitation[] => {
  const cited = new Set(
    [...textOf(message).matchAll(CITATION_PATTERN)].map((m) => Number(m[1]))
  )

  return citationsOf(message).filter((c) => cited.has(c.n))
}

// A saved turn the server never finished, e.g. the process restarted mid-answer
const isInterrupted = (message: TAskMessage) => {
  const status = message.metadata?.status

  return status === "failed" || status === "answering"
}

const isStopped = (message: TAskMessage) =>
  message.metadata?.status === "stopped"

const isNotFound = (message: TAskMessage) =>
  textOf(message).trim() === NOT_FOUND_ANSWER

// The transport puts the raw response body in the message on HTTP errors
const toErrorMessage = (error: Error) => {
  try {
    const body = JSON.parse(error.message)

    return body?.error?.message ?? "Something went wrong"
  } catch {
    return error.message || "Something went wrong"
  }
}

export const AskPresenter = {
  toCitation,
  textOf,
  toSegments,
  citedSources,
  isNotFound,
  isInterrupted,
  isStopped,
  toErrorMessage,
  toConversation,
  toConversationItem,
}
