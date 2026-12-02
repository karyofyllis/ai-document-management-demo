import {
  IUsageByModel,
  IUsageByUser,
  IUsageReport,
  TUsageKind,
  USAGE_RANGES,
} from "@/domain/usage/entities/usage-report.entity"
import {
  TUsageMemberRow,
  TUsageModelRow,
  TUsageRangeOption,
  TUsageView,
} from "@/ui/usage/data/types"

const KIND_LABELS: Record<TUsageKind, string> = {
  embed: "Embedding",
  chat: "Chat",
}

const numberFormat = new Intl.NumberFormat("en-US")
const compactFormat = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
})
const dayFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
})

// $12.34, small amounts keep enough digits to not read as $0.00
const formatCost = (usd: number) => {
  if (usd === 0) return "$0"
  if (usd < 0.01) return `$${usd.toPrecision(2)}`

  return `$${usd.toFixed(2)}`
}

const formatTokens = (tokens: number) =>
  tokens < 1000 ? numberFormat.format(tokens) : compactFormat.format(tokens)

const formatLatency = (ms: number) =>
  ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`

const toModelRow = (row: IUsageByModel): TUsageModelRow => {
  const tokens = row.inputTokens + row.outputTokens

  return {
    id: `${row.kind}:${row.model}`,
    model: row.model,
    kindLabel: KIND_LABELS[row.kind],
    calls: row.calls,
    tokens,
    tokensLabel: formatTokens(tokens),
    costUsd: row.costUsd,
    costLabel: formatCost(row.costUsd),
    latencyLabel: formatLatency(row.avgLatencyMs),
  }
}

const toMemberRow = (row: IUsageByUser): TUsageMemberRow => {
  const tokens = row.inputTokens + row.outputTokens
  const isSystem = row.userId === null || row.name === null

  return {
    id: row.userId ?? "system",
    name: isSystem ? "Document processing" : (row.name ?? ""),
    email: isSystem ? null : row.email,
    isSystem,
    calls: row.calls,
    tokens,
    tokensLabel: formatTokens(tokens),
    costUsd: row.costUsd,
    costLabel: formatCost(row.costUsd),
  }
}

export const UsagePresenter = {
  formatCost,
  formatTokens,
  formatLatency,

  rangeOptions: (): TUsageRangeOption[] =>
    USAGE_RANGES.map((r) => ({ value: String(r), label: `${r} days` })),

  toView: (report: IUsageReport): TUsageView => {
    const { totals } = report

    return {
      rangeLabel: `Last ${report.range} days, UTC`,
      stats: [
        {
          label: "Cost",
          value: formatCost(totals.costUsd),
          hint: "Embeddings and chat",
        },
        {
          label: "Tokens",
          value: formatTokens(totals.inputTokens + totals.outputTokens),
          hint: `${formatTokens(totals.inputTokens)} in, ${formatTokens(totals.outputTokens)} out`,
        },
        {
          label: "Calls",
          value: numberFormat.format(totals.calls),
          hint: "Model requests",
        },
        {
          label: "Avg latency",
          value: totals.calls ? formatLatency(totals.avgLatencyMs) : "None",
          hint: "Per request",
        },
      ],
      days: report.days.map((d) => ({
        day: d.day,
        label: dayFormat.format(new Date(`${d.day}T00:00:00Z`)),
        embed: d.embedCostUsd,
        chat: d.chatCostUsd,
      })),
      hasCalls: totals.calls > 0,
      models: report.byModel.map(toModelRow),
      members: report.byUser.map(toMemberRow),
    }
  },
}
