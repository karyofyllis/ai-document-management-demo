import {
  AGENT_ACTION_STUCK_AFTER_MS,
  OUTCOME_UNKNOWN_ERROR,
} from "@/domain/agent/entities/agent-action.entity"
import { IAgentActionRepository } from "@/domain/agent/ports/agent-action.repository"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IReconcileAgentActionsCommand {
  now: Date
}

// Approvals whose final save failed or whose server died: close them so the card stops spinning
@injectable()
export class ReconcileAgentActions {
  constructor(
    @inject(TOKENS.AgentActionRepository)
    private readonly repo: IAgentActionRepository
  ) {}

  async execute({ now }: IReconcileAgentActionsCommand) {
    const claimedBefore = new Date(now.getTime() - AGENT_ACTION_STUCK_AFTER_MS)
    const stuck = await this.repo.findStuckRunning(claimedBefore)
    const closed: string[] = []

    for (const action of stuck) {
      const isClosed = await this.repo.closeStuck(
        action.workspaceId,
        action.id,
        { items: [], error: OUTCOME_UNKNOWN_ERROR, outcomeUnknown: true },
        {
          workspaceId: action.workspaceId,
          actorId: null,
          action: "agent_action.outcome_unknown",
          targetType: "agent_action",
          targetId: action.id,
          meta: {
            kind: action.kind,
            summary: action.summary.text,
            args: action.args,
            conversationId: action.conversationId,
            approvedBy: action.userId,
            approvedAt: action.resolvedAt?.toISOString() ?? null,
            status: "failed",
          },
        }
      )
      if (isClosed) closed.push(action.id)
    }

    return { closed }
  }
}
