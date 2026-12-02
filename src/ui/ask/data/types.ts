import { UIMessage } from "ai"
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

export type TAskMessage = UIMessage<
  TAskMessageMetadata,
  { citations: TCitation[] }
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
