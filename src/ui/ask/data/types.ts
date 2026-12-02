import { UIMessage } from "ai"
import {
  TAgentActionKind,
  TAgentActionStatus,
} from "@/domain/agent/entities/agent-action.entity"
import { TTurnStatus } from "@/domain/ask/entities/conversation.entity"

export type TCitation = {
  n: number
  documentId: string
  title: string
  page: number | null
  label: string
  // false when the reader lost access after the answer was saved
  available: boolean
}

export type TAskMessageMetadata = {
  status?: TTurnStatus
}

// A change the assistant suggested, shown as a card to approve or reject
export type TAgentActionView = {
  id: string
  kind: TAgentActionKind
  summary: string
  items: { type: "folder" | "document"; name: string }[]
  status: TAgentActionStatus
  expiresAt: number
  // Items that could not be changed when it ran
  failures: { name: string; error: string }[]
  doneCount: number
  // Closed by maintenance after approve: it may have run fully, partly or not at all
  isOutcomeUnknown: boolean
}

export type TActionCardTone =
  "waiting" | "working" | "done" | "problem" | "closed"

// How the card looks at a given moment
export type TActionCardState = {
  label: string
  tone: TActionCardTone
  canResolve: boolean
}

// What the assistant is doing between pieces of text ("Searching documents")
export type TAskActivity = {
  label: string
}

export type TAskMessage = UIMessage<
  TAskMessageMetadata,
  { citations: TCitation[]; action: TAgentActionView; activity: TAskActivity }
>

export type TAnswerSegment =
  | { type: "text"; text: string }
  | { type: "citation"; n: number; citation: TCitation | null }

export type TConversationItem = {
  id: string
  title: string
  href: string
}

export type TConversation = {
  id: string
  title: string
  messages: TAskMessage[]
}
