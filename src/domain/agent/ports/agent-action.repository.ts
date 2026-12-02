import {
  IAgentAction,
  IAgentActionResult,
  IAgentActionSummary,
  TAgentActionKind,
} from "@/domain/agent/entities/agent-action.entity"
import { IAuditEntry } from "@/domain/shared/audit-entry"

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
  // Atomic pending -> rejected. The audit entry is written in the same transaction
  reject(
    workspaceId: string,
    id: string,
    now: Date,
    audit: IAuditEntry
  ): Promise<boolean>
  // running -> done / failed, with the audit entry in the same transaction
  finish(
    workspaceId: string,
    id: string,
    status: "done" | "failed",
    result: IAgentActionResult,
    audit: IAuditEntry
  ): Promise<void>
  expire(workspaceId: string, id: string): Promise<void>
  // Claimed (running) before this time and never finished
  findStuckRunning(claimedBefore: Date): Promise<IAgentAction[]>
  // running -> failed with the audit entry, in one transaction; false if it finished meanwhile
  closeStuck(
    workspaceId: string,
    id: string,
    result: IAgentActionResult,
    audit: IAuditEntry
  ): Promise<boolean>
  // A retried turn: pending cards expire and every card of the earlier attempt is hidden
  supersedeTurn(workspaceId: string, turnId: string): Promise<void>
  // The current attempt of each turn only
  listForConversation(
    workspaceId: string,
    conversationId: string
  ): Promise<IAgentAction[]>
}
