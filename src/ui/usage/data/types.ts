export type TUsageStat = {
  label: string
  value: string
  hint: string
}

export type TUsageDayPoint = {
  day: string
  label: string
  embed: number
  chat: number
}

export type TUsageModelRow = {
  id: string
  model: string
  kindLabel: string
  calls: number
  tokens: number
  tokensLabel: string
  costUsd: number
  costLabel: string
  latencyLabel: string
}

export type TUsageMemberRow = {
  id: string
  name: string
  email: string | null
  // Worker calls have no user
  isSystem: boolean
  calls: number
  tokens: number
  tokensLabel: string
  costUsd: number
  costLabel: string
}

export type TUsageRangeOption = {
  value: string
  label: string
}

export type TUsageView = {
  rangeLabel: string
  stats: TUsageStat[]
  days: TUsageDayPoint[]
  hasCalls: boolean
  models: TUsageModelRow[]
  members: TUsageMemberRow[]
}
