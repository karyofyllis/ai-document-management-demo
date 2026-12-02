import {
  IAgentAction,
  IAgentActionResult,
} from "@/domain/agent/entities/agent-action.entity"
import {
  IAgentActionRepository,
  ICreateAgentActionInput,
} from "@/domain/agent/ports/agent-action.repository"

export class FakeAgentActionRepository implements IAgentActionRepository {
  actions: IAgentAction[] = []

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

  async reject(workspaceId: string, id: string, now: Date) {
    return this.transition(workspaceId, id, now, "rejected")
  }

  async finish(
    workspaceId: string,
    id: string,
    status: "done" | "failed",
    result: IAgentActionResult
  ) {
    const action = this.find(workspaceId, id)
    if (action?.status !== "running") return

    action.status = status
    action.result = result
  }

  async expire(workspaceId: string, id: string) {
    const action = this.find(workspaceId, id)
    if (action?.status === "pending") action.status = "expired"
  }

  async expirePendingForTurn(workspaceId: string, turnId: string) {
    this.actions
      .filter(
        (a) =>
          a.workspaceId === workspaceId &&
          a.turnId === turnId &&
          a.status === "pending"
      )
      .forEach((a) => {
        a.status = "expired"
      })
  }

  async listForConversation(workspaceId: string, conversationId: string) {
    return this.actions.filter(
      (a) =>
        a.workspaceId === workspaceId && a.conversationId === conversationId
    )
  }
}
