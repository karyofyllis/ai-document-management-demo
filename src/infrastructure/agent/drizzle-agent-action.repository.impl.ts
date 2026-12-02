import { and, asc, eq, gt, isNull, lt } from "drizzle-orm"
import { agentActions, auditLog } from "@/db/schema"
import {
  IAgentAction,
  IAgentActionResult,
  IAgentActionSummary,
} from "@/domain/agent/entities/agent-action.entity"
import {
  IAgentActionRepository,
  ICreateAgentActionInput,
} from "@/domain/agent/ports/agent-action.repository"
import { IAuditEntry } from "@/domain/shared/audit-entry"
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
  supersededAt: row.supersededAt,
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

  // Both rows or neither: an outcome is never stored without its audit entry
  async reject(workspaceId: string, id: string, now: Date, audit: IAuditEntry) {
    return await this.db.transaction(async (tx) => {
      const rows = await tx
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
      if (rows.length === 0) return false

      await tx.insert(auditLog).values(audit)

      return true
    })
  }

  async finish(
    workspaceId: string,
    id: string,
    status: "done" | "failed",
    result: IAgentActionResult,
    audit: IAuditEntry
  ) {
    await this.db.transaction(async (tx) => {
      const rows = await tx
        .update(agentActions)
        .set({
          status,
          result: result as unknown as Record<string, unknown>,
        })
        .where(and(byId(workspaceId, id), eq(agentActions.status, "running")))
        .returning({ id: agentActions.id })
      if (rows.length === 0) return

      await tx.insert(auditLog).values(audit)
    })
  }

  async expire(workspaceId: string, id: string) {
    await this.db
      .update(agentActions)
      .set({ status: "expired" })
      .where(and(byId(workspaceId, id), eq(agentActions.status, "pending")))
  }

  async findStuckRunning(claimedBefore: Date) {
    const rows = await this.db
      .select()
      .from(agentActions)
      .where(
        and(
          eq(agentActions.status, "running"),
          lt(agentActions.resolvedAt, claimedBefore)
        )
      )
      .limit(100)

    return rows.map(toAction)
  }

  async closeStuck(
    workspaceId: string,
    id: string,
    result: IAgentActionResult,
    audit: IAuditEntry
  ) {
    return await this.db.transaction(async (tx) => {
      const rows = await tx
        .update(agentActions)
        .set({
          status: "failed",
          result: result as unknown as Record<string, unknown>,
        })
        .where(and(byId(workspaceId, id), eq(agentActions.status, "running")))
        .returning({ id: agentActions.id })
      if (rows.length === 0) return false

      await tx.insert(auditLog).values(audit)

      return true
    })
  }

  async supersedeTurn(workspaceId: string, turnId: string) {
    const ofTurn = and(
      eq(agentActions.workspaceId, workspaceId),
      eq(agentActions.turnId, turnId)
    )

    await this.db.transaction(async (tx) => {
      await tx
        .update(agentActions)
        .set({ status: "expired" })
        .where(and(ofTurn, eq(agentActions.status, "pending")))
      await tx
        .update(agentActions)
        .set({ supersededAt: new Date() })
        .where(and(ofTurn, isNull(agentActions.supersededAt)))
    })
  }

  async listForConversation(workspaceId: string, conversationId: string) {
    const rows = await this.db
      .select()
      .from(agentActions)
      .where(
        and(
          eq(agentActions.workspaceId, workspaceId),
          eq(agentActions.conversationId, conversationId),
          isNull(agentActions.supersededAt)
        )
      )
      .orderBy(asc(agentActions.createdAt))

    return rows.map(toAction)
  }
}
