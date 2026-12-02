import { IActor } from "@/domain/shared/actor"
import {
  fillUsageDays,
  IUsageReport,
  TUsageRange,
  usageRangeStart,
} from "@/domain/usage/entities/usage-report.entity"
import { IUsageReportRepository } from "@/domain/usage/ports/usage-report.repository"
import { RequireMember } from "@/domain/workspaces/use-cases/require-member.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IGetUsageReportCommand {
  actor: IActor
  workspaceId: string
  range: TUsageRange
  now?: Date
}

@injectable()
export class GetUsageReport {
  constructor(
    @inject(RequireMember) private readonly requireMember: RequireMember,
    @inject(TOKENS.UsageReportRepository)
    private readonly repo: IUsageReportRepository
  ) {}

  async execute({
    actor,
    workspaceId,
    range,
    now = new Date(),
  }: IGetUsageReportCommand): Promise<IUsageReport> {
    // Cost covers every member's calls, so admins only
    await this.requireMember.execute({
      workspaceId,
      userId: actor.id,
      minRole: "admin",
    })

    const from = usageRangeStart(now, range)
    const query = { workspaceId, from }

    const [totals, daily, byModel, byUser] = await Promise.all([
      this.repo.totals(query),
      this.repo.daily(query),
      this.repo.byModel(query),
      this.repo.byUser(query),
    ])

    return {
      range,
      from,
      totals,
      days: fillUsageDays(daily, from, range),
      byModel,
      byUser,
    }
  }
}
