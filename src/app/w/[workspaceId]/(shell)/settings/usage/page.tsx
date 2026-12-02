import { resolve } from "@/core/container"
import { GetUsageReport } from "@/domain/usage/use-cases/get-usage-report.use-case"
import { requirePageMember } from "@/core/session"
import { UsageByMemberTable } from "@/ui/usage/components/usage-by-member-table"
import { UsageByModelTable } from "@/ui/usage/components/usage-by-model-table"
import { UsageChart } from "@/ui/usage/components/usage-chart"
import { UsageRangeToggle } from "@/ui/usage/components/usage-range-toggle"
import { UsageStats } from "@/ui/usage/components/usage-stats"
import { UsagePresenter } from "@/ui/usage/lib/usage.presenter"
import {
  DEFAULT_USAGE_RANGE,
  UsageRangeSchema,
} from "@/ui/usage/schemas/usage-range.schema"

export default async function UsagePage({
  params,
  searchParams,
}: {
  params: Promise<{ workspaceId: string }>
  searchParams: Promise<{ range?: string }>
}) {
  const { workspaceId } = await params
  const { range } = await searchParams
  const { actor } = await requirePageMember(workspaceId, "admin")
  const parsed = UsageRangeSchema.safeParse(range)

  const report = await resolve(GetUsageReport).execute({
    actor,
    workspaceId,
    range: parsed.success ? parsed.data : DEFAULT_USAGE_RANGE,
  })
  const view = UsagePresenter.toView(report)

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Usage</h1>
          <p className="text-sm text-muted-foreground">
            Model calls in this workspace. {view.rangeLabel}.
          </p>
        </div>
        <UsageRangeToggle
          value={String(report.range)}
          options={UsagePresenter.rangeOptions()}
        />
      </div>

      <UsageStats stats={view.stats} />
      <UsageChart days={view.days} hasCalls={view.hasCalls} />

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold">By model</h2>
          <UsageByModelTable models={view.models} />
        </section>
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold">By member</h2>
          <UsageByMemberTable members={view.members} />
        </section>
      </div>
    </div>
  )
}
