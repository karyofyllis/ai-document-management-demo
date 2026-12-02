import {
  IAgentAction,
  IAgentActionResult,
  IAgentActionSummary,
  TAgentActionKind,
} from "@/domain/agent/entities/agent-action.entity"

export interface ICreateAgentActionInput {
  workspaceId: string
  userId: string
  conversationId: string
  turnId: string
  kind: TAgentActionKind
  args: Record<string, unknown>
  summary: IAgentActionSummary
  expiresAt: Date
}

export interface IAgentActionRepository {
  create(input: ICreateAgentActionInput): Promise<IAgentAction>
  findOwned(
    workspaceId: string,
    userId: string,
    id: string
  ): Promise<IAgentAction | null>
  // Atomic pending -> running while not expired; false when someone else got there first
  claim(workspaceId: string, id: string, now: Date): Promise<boolean>
  // Atomic pending -> rejected
  reject(workspaceId: string, id: string, now: Date): Promise<boolean>
  finish(
    workspaceId: string,
    id: string,
    status: "done" | "failed",
    result: IAgentActionResult
  ): Promise<void>
  expire(workspaceId: string, id: string): Promise<void>
  // A retried turn: its earlier cards must not be approved next to the new ones
  expirePendingForTurn(workspaceId: string, turnId: string): Promise<void>
  listForConversation(
    workspaceId: string,
    conversationId: string
  ): Promise<IAgentAction[]>
}
