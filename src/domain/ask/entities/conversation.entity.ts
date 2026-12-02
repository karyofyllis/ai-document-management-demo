import { IAgentAction } from "@/domain/agent/entities/agent-action.entity"
import { isUuid } from "@/domain/shared/ids"
import { ICitation } from "@/domain/ask/entities/source.entity"

export const CONVERSATION_TITLE_MAX_LENGTH = 80

export const TURN_STATUSES = [
  "answering",
  "complete",
  "stopped",
  "failed",
] as const

export type TTurnStatus = (typeof TURN_STATUSES)[number]

export interface IConversation {
  id: string
  workspaceId: string
  userId: string
  title: string
  createdAt: Date
  updatedAt: Date
}

export interface IConversationTurn {
  id: string
  conversationId: string
  clientMessageId: string
  question: string
  answer: string
  citations: ICitation[]
  status: TTurnStatus
  createdAt: Date
}

// A citation shown again later: the reader may have lost access since
export type TStoredCitation =
  (ICitation & { available: true }) | { n: number; available: false }

export interface IConversationTurnView extends Omit<
  IConversationTurn,
  "citations"
> {
  citations: TStoredCitation[]
  // Suggested changes of the turn's latest attempt, oldest first
  actions: IAgentAction[]
}

export interface IConversationView extends IConversation {
  turns: IConversationTurnView[]
}

export const isConversationId = isUuid

export const toConversationTitle = (question: string) => {
  const oneLine = question.replace(/\s+/g, " ").trim()
  if (oneLine.length <= CONVERSATION_TITLE_MAX_LENGTH) return oneLine

  return `${oneLine.slice(0, CONVERSATION_TITLE_MAX_LENGTH - 1).trimEnd()}…`
}

export const toStoredCitations = (
  citations: ICitation[],
  readableIds: Set<string>
): TStoredCitation[] =>
  citations.map((c) =>
    readableIds.has(c.documentId)
      ? { ...c, available: true }
      : { n: c.n, available: false }
  )
