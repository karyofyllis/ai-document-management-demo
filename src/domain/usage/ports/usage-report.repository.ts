import {
  IUsageByModel,
  IUsageByUser,
  IUsageDay,
  IUsageTotals,
} from "@/domain/usage/entities/usage-report.entity"

export interface IUsageReportQuery {
  workspaceId: string
  from: Date
}

export interface IUsageReportRepository {
  totals(query: IUsageReportQuery): Promise<IUsageTotals>
  // Only days with calls; the use case fills the gaps
  daily(query: IUsageReportQuery): Promise<IUsageDay[]>
  byModel(query: IUsageReportQuery): Promise<IUsageByModel[]>
  byUser(query: IUsageReportQuery): Promise<IUsageByUser[]>
}
