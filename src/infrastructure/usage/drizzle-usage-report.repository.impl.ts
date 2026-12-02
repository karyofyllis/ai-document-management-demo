import { and, asc, desc, eq, gte, sql } from "drizzle-orm"
import { llmUsage, user } from "@/db/schema"
import {
  IUsageReportQuery,
  IUsageReportRepository,
} from "@/domain/usage/ports/usage-report.repository"
import { TDb } from "@/infrastructure/db/client"
import { inject, injectable } from "@/domain/shared/di"
import { INFRA_TOKENS } from "@/infrastructure/tokens"

const costSum = sql`coalesce(sum(${llmUsage.costUsd}), 0)::float8`

const totalsSelect = {
  calls: sql`count(*)::int`.mapWith(Number),
  inputTokens: sql`coalesce(sum(${llmUsage.inputTokens}), 0)::int8`.mapWith(
    Number
  ),
  outputTokens: sql`coalesce(sum(${llmUsage.outputTokens}), 0)::int8`.mapWith(
    Number
  ),
  costUsd: costSum.mapWith(Number),
  avgLatencyMs:
    sql`coalesce(round(avg(${llmUsage.latencyMs})), 0)::int`.mapWith(Number),
}

const dayKey = sql<string>`to_char(date_trunc('day', ${llmUsage.createdAt} at time zone 'UTC'), 'YYYY-MM-DD')`

@injectable()
export class DrizzleUsageReportRepository implements IUsageReportRepository {
  constructor(@inject(INFRA_TOKENS.Db) private readonly db: TDb) {}

  private inRange({ workspaceId, from }: IUsageReportQuery) {
    return and(
      eq(llmUsage.workspaceId, workspaceId),
      gte(llmUsage.createdAt, from)
    )
  }

  async totals(query: IUsageReportQuery) {
    const [row] = await this.db
      .select(totalsSelect)
      .from(llmUsage)
      .where(this.inRange(query))

    return row
  }

  async daily(query: IUsageReportQuery) {
    return await this.db
      .select({
        day: dayKey,
        calls: sql`count(*)::int`.mapWith(Number),
        embedCostUsd:
          sql`coalesce(sum(${llmUsage.costUsd}) filter (where ${llmUsage.kind} = 'embed'), 0)::float8`.mapWith(
            Number
          ),
        chatCostUsd:
          sql`coalesce(sum(${llmUsage.costUsd}) filter (where ${llmUsage.kind} = 'chat'), 0)::float8`.mapWith(
            Number
          ),
      })
      .from(llmUsage)
      .where(this.inRange(query))
      .groupBy(dayKey)
      .orderBy(asc(dayKey))
  }

  async byModel(query: IUsageReportQuery) {
    return await this.db
      .select({
        kind: llmUsage.kind,
        model: llmUsage.model,
        ...totalsSelect,
      })
      .from(llmUsage)
      .where(this.inRange(query))
      .groupBy(llmUsage.kind, llmUsage.model)
      .orderBy(desc(costSum))
  }

  async byUser(query: IUsageReportQuery) {
    return await this.db
      .select({
        userId: llmUsage.userId,
        name: user.name,
        email: user.email,
        ...totalsSelect,
      })
      .from(llmUsage)
      .leftJoin(user, eq(user.id, llmUsage.userId))
      .where(this.inRange(query))
      .groupBy(llmUsage.userId, user.name, user.email)
      .orderBy(desc(costSum))
  }
}
