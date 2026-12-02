import {
  IUsageByModel,
  IUsageByUser,
  IUsageDay,
  IUsageTotals,
} from "@/domain/usage/entities/usage-report.entity"
import {
  IUsageReportQuery,
  IUsageReportRepository,
} from "@/domain/usage/ports/usage-report.repository"

export class FakeUsageReportRepository implements IUsageReportRepository {
  queries: IUsageReportQuery[] = []
  totalsResult: IUsageTotals = {
    calls: 0,
    inputTokens: 0,
    outputTokens: 0,
    costUsd: 0,
    avgLatencyMs: 0,
  }
  dailyResult: IUsageDay[] = []
  byModelResult: IUsageByModel[] = []
  byUserResult: IUsageByUser[] = []

  async totals(query: IUsageReportQuery) {
    this.queries.push(query)

    return this.totalsResult
  }

  async daily(query: IUsageReportQuery) {
    this.queries.push(query)

    return this.dailyResult
  }

  async byModel(query: IUsageReportQuery) {
    this.queries.push(query)

    return this.byModelResult
  }

  async byUser(query: IUsageReportQuery) {
    this.queries.push(query)

    return this.byUserResult
  }
}
