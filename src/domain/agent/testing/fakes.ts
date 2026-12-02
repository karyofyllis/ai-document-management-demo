import {
  IAgentAction,
  IAgentActionResult,
} from "@/domain/agent/entities/agent-action.entity"
import {
  IAgentActionRepository,
  ICreateAgentActionInput,
} from "@/domain/agent/ports/agent-action.repository"
import { IAuditEntry } from "@/domain/shared/audit-entry"

export class FakeAgentActionRepository implements IAgentActionRepository {
  actions: IAgentAction[] = []
  audits: IAuditEntry[] = []
  // Makes finish fail, like a lost database connection after the action ran
  failFinish = false

  private find(workspaceId: string, id: string) {
    return this.actions.find(
      (a) => a.workspaceId === workspaceId && a.id === id
    )
  }

  async create(input: ICreateAgentActionInput) {
    const action: IAgentAction = {
      ...input,
      id: crypto.randomUUID(),
      status: "pending",
      result: null,
      resolvedAt: null,
      supersededAt: null,
      createdAt: new Date(),
    }
    this.actions.push(action)

    return { ...action }
  }

  async findOwned(workspaceId: string, userId: string, id: string) {
    const action = this.find(workspaceId, id)
    if (!action || action.userId !== userId) return null

    return { ...action }
  }

  private transition(
    workspaceId: string,
    id: string,
    now: Date,
    status: "running" | "rejected"
  ) {
    const action = this.find(workspaceId, id)
    const isOpen =
      action?.status === "pending" && action.expiresAt.getTime() > now.getTime()
    if (!action || !isOpen) return false

    action.status = status
    action.resolvedAt = now

    return true
  }

  async claim(workspaceId: string, id: string, now: Date) {
    return this.transition(workspaceId, id, now, "running")
  }

  async reject(workspaceId: string, id: string, now: Date, audit: IAuditEntry) {
    const rejected = this.transition(workspaceId, id, now, "rejected")
    if (rejected) this.audits.push(audit)

    return rejected
  }

  async finish(
    workspaceId: string,
    id: string,
    status: "done" | "failed",
    result: IAgentActionResult,
    audit: IAuditEntry
  ) {
    if (this.failFinish) throw new Error("connection lost")

    const action = this.find(workspaceId, id)
    if (action?.status !== "running") return

    action.status = status
    action.result = result
    this.audits.push(audit)
  }

  async expire(workspaceId: string, id: string) {
    const action = this.find(workspaceId, id)
    if (action?.status === "pending") action.status = "expired"
  }

  async findStuckRunning(claimedBefore: Date) {
    return this.actions.filter(
      (a) =>
        a.status === "running" &&
        a.resolvedAt !== null &&
        a.resolvedAt.getTime() < claimedBefore.getTime()
    )
  }

  async closeStuck(
    workspaceId: string,
    id: string,
    result: IAgentActionResult,
    audit: IAuditEntry
  ) {
    const action = this.find(workspaceId, id)
    if (action?.status !== "running") return false

    action.status = "failed"
    action.result = result
    this.audits.push(audit)

    return true
  }

  async supersedeTurn(workspaceId: string, turnId: string) {
    this.actions
      .filter((a) => a.workspaceId === workspaceId && a.turnId === turnId)
      .forEach((a) => {
        if (a.status === "pending") a.status = "expired"
        a.supersededAt ??= new Date()
      })
  }

  async listForConversation(workspaceId: string, conversationId: string) {
    return this.actions.filter(
      (a) =>
        a.workspaceId === workspaceId &&
        a.conversationId === conversationId &&
        a.supersededAt === null
    )
  }
}
