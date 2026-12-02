export const USAGE_RANGES = [7, 30, 90] as const

export type TUsageRange = (typeof USAGE_RANGES)[number]

export type TUsageKind = "embed" | "chat"

export interface IUsageTotals {
  calls: number
  inputTokens: number
  outputTokens: number
  costUsd: number
  avgLatencyMs: number
}

export interface IUsageDay {
  // YYYY-MM-DD in UTC
  day: string
  calls: number
  embedCostUsd: number
  chatCostUsd: number
}

export interface IUsageByModel extends IUsageTotals {
  kind: TUsageKind
  model: string
}

export interface IUsageByUser extends IUsageTotals {
  // null for worker calls and deleted users
  userId: string | null
  name: string | null
  email: string | null
}

export interface IUsageReport {
  range: TUsageRange
  from: Date
  totals: IUsageTotals
  days: IUsageDay[]
  byModel: IUsageByModel[]
  byUser: IUsageByUser[]
}

const DAY_MS = 24 * 60 * 60 * 1000

const toDayKey = (date: Date) => date.toISOString().slice(0, 10)

// Midnight UTC, (range - 1) days before today, so the range includes today
export const usageRangeStart = (now: Date, range: TUsageRange) => {
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  )

  return new Date(today - (range - 1) * DAY_MS)
}

// One row per day, zeros where there were no calls
export const fillUsageDays = (
  rows: IUsageDay[],
  from: Date,
  range: TUsageRange
): IUsageDay[] => {
  const byDay = new Map(rows.map((r) => [r.day, r]))

  return Array.from({ length: range }, (_, i) => {
    const day = toDayKey(new Date(from.getTime() + i * DAY_MS))

    return (
      byDay.get(day) ?? {
        day,
        calls: 0,
        embedCostUsd: 0,
        chatCostUsd: 0,
      }
    )
  })
}
