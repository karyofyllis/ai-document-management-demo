import { ICitation } from "@/domain/ask/entities/source.entity"
import {
  IConversation,
  IConversationTurn,
  TTurnStatus,
} from "@/domain/ask/entities/conversation.entity"

export interface ICreateConversationInput {
  id: string
  workspaceId: string
  userId: string
  title: string
}

export interface IStartTurnInput {
  workspaceId: string
  conversationId: string
  clientMessageId: string
  question: string
}

export interface IFinishTurnInput {
  answer: string
  citations: ICitation[]
  status: TTurnStatus
}

export interface IConversationRepository {
  // Any owner: used to tell "new" from "someone else's"
  findById(id: string): Promise<IConversation | null>
  findOwned(
    workspaceId: string,
    userId: string,
    id: string
  ): Promise<IConversation | null>
  create(input: ICreateConversationInput): Promise<IConversation>
  listOwned(
    workspaceId: string,
    userId: string,
    limit: number
  ): Promise<IConversation[]>
  // Upsert on (conversation, clientMessageId): a retry resets the same turn
  startTurn(input: IStartTurnInput): Promise<string>
  finishTurn(
    workspaceId: string,
    turnId: string,
    input: IFinishTurnInput
  ): Promise<void>
  findTurns(
    workspaceId: string,
    conversationId: string
  ): Promise<IConversationTurn[]>
  // Returns false when nothing was deleted
  deleteOwned(workspaceId: string, userId: string, id: string): Promise<boolean>
}
