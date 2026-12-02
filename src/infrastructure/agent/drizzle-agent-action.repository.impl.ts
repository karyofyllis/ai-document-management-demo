import { and, asc, eq, gt } from "drizzle-orm"
import { agentActions } from "@/db/schema"
import {
  IAgentAction,
  IAgentActionResult,
  IAgentActionSummary,
} from "@/domain/agent/entities/agent-action.entity"
import {
  IAgentActionRepository,
  ICreateAgentActionInput,
} from "@/domain/agent/ports/agent-action.repository"
import { isUuid } from "@/domain/shared/ids"
import { TDb } from "@/infrastructure/db/client"
import { inject, injectable } from "@/domain/shared/di"
import { INFRA_TOKENS } from "@/infrastructure/tokens"

type TRow = typeof agentActions.$inferSelect

const toAction = (row: TRow): IAgentAction => ({
  id: row.id,
  workspaceId: row.workspaceId,
  userId: row.userId,
  conversationId: row.conversationId,
  turnId: row.turnId,
  kind: row.kind,
  args: row.args,
  summary: row.summary as unknown as IAgentActionSummary,
  status: row.status,
  result: row.result as unknown as IAgentActionResult | null,
  expiresAt: row.expiresAt,
  resolvedAt: row.resolvedAt,
  createdAt: row.createdAt,
})

const byId = (workspaceId: string, id: string) =>
  and(eq(agentActions.workspaceId, workspaceId), eq(agentActions.id, id))

@injectable()
export class DrizzleAgentActionRepository implements IAgentActionRepository {
  constructor(@inject(INFRA_TOKENS.Db) private readonly db: TDb) {}

  async create(input: ICreateAgentActionInput) {
    const [row] = await this.db
      .insert(agentActions)
      .values({
        ...input,
        summary: input.summary as unknown as Record<string, unknown>,
      })
      .returning()

    return toAction(row)
  }

  async findOwned(workspaceId: string, userId: string, id: string) {
    // A malformed id is just "not found", not a Postgres cast error
    if (!isUuid(id)) return null

    const [row] = await this.db
      .select()
      .from(agentActions)
      .where(and(byId(workspaceId, id), eq(agentActions.userId, userId)))
      .limit(1)

    return row ? toAction(row) : null
  }

  // The status check and the update are one statement, so two clicks cannot both win
  async claim(workspaceId: string, id: string, now: Date) {
    const rows = await this.db
      .update(agentActions)
      .set({ status: "running", resolvedAt: now })
      .where(
        and(
          byId(workspaceId, id),
          eq(agentActions.status, "pending"),
          gt(agentActions.expiresAt, now)
        )
      )
      .returning({ id: agentActions.id })

    return rows.length === 1
  }

  async reject(workspaceId: string, id: string, now: Date) {
    const rows = await this.db
      .update(agentActions)
      .set({ status: "rejected", resolvedAt: now })
      .where(
        and(
          byId(workspaceId, id),
          eq(agentActions.status, "pending"),
          gt(agentActions.expiresAt, now)
        )
      )
      .returning({ id: agentActions.id })

    return rows.length === 1
  }

  async finish(
    workspaceId: string,
    id: string,
    status: "done" | "failed",
    result: IAgentActionResult
  ) {
    await this.db
      .update(agentActions)
      .set({
        status,
        result: result as unknown as Record<string, unknown>,
      })
      .where(and(byId(workspaceId, id), eq(agentActions.status, "running")))
  }

  async expire(workspaceId: string, id: string) {
    await this.db
      .update(agentActions)
      .set({ status: "expired" })
      .where(and(byId(workspaceId, id), eq(agentActions.status, "pending")))
  }

  async expirePendingForTurn(workspaceId: string, turnId: string) {
    await this.db
      .update(agentActions)
      .set({ status: "expired" })
      .where(
        and(
          eq(agentActions.workspaceId, workspaceId),
          eq(agentActions.turnId, turnId),
          eq(agentActions.status, "pending")
        )
      )
  }

  async listForConversation(workspaceId: string, conversationId: string) {
    const rows = await this.db
      .select()
      .from(agentActions)
      .where(
        and(
          eq(agentActions.workspaceId, workspaceId),
          eq(agentActions.conversationId, conversationId)
        )
      )
      .orderBy(asc(agentActions.createdAt))

    return rows.map(toAction)
  }
}
