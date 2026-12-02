import { describe, expect, it } from "vitest"
import { IUsageReport } from "@/domain/usage/entities/usage-report.entity"
import { UsagePresenter } from "@/ui/usage/lib/usage.presenter"

const totals = {
  calls: 2,
  inputTokens: 1200,
  outputTokens: 300,
  costUsd: 0.0123,
  avgLatencyMs: 850,
}

const report = (overrides?: Partial<IUsageReport>): IUsageReport => ({
  range: 7,
  from: new Date("2026-11-26T00:00:00Z"),
  totals,
  days: [
    { day: "2026-12-02", calls: 2, embedCostUsd: 0.0003, chatCostUsd: 0.012 },
  ],
  byModel: [{ kind: "chat", model: "claude-sonnet-5-5", ...totals }],
  byUser: [
    { userId: "u-1", name: "Maria", email: "maria@example.com", ...totals },
    { userId: null, name: null, email: null, ...totals },
  ],
  ...overrides,
})

describe("UsagePresenter formats", () => {
  it.each([
    [0, "$0"],
    [0.000123, "$0.00012"],
    [0.0123, "$0.01"],
    [12.345, "$12.35"],
  ])("formats cost %d as %s", (usd, label) => {
    expect(UsagePresenter.formatCost(usd)).toBe(label)
  })

  it.each([
    [950, "950"],
    [12400, "12.4K"],
    [3_000_000, "3M"],
  ])("formats %d tokens as %s", (tokens, label) => {
    expect(UsagePresenter.formatTokens(tokens)).toBe(label)
  })

  it.each([
    [850, "850 ms"],
    [2340, "2.3 s"],
  ])("formats %d ms latency as %s", (ms, label) => {
    expect(UsagePresenter.formatLatency(ms)).toBe(label)
  })
})

describe("UsagePresenter.toView", () => {
  it("builds stats, day labels and rows", () => {
    const view = UsagePresenter.toView(report())

    expect(view.rangeLabel).toBe("Last 7 days, UTC")
    expect(view.stats.map((s) => s.value)).toEqual([
      "$0.01",
      "1.5K",
      "2",
      "850 ms",
    ])
    expect(view.days[0]).toEqual({
      day: "2026-12-02",
      label: "2 Dec",
      embed: 0.0003,
      chat: 0.012,
    })
    expect(view.models[0]).toMatchObject({
      kindLabel: "Chat",
      tokens: 1500,
    })
    expect(view.hasCalls).toBe(true)
  })

  it("labels calls without a user as document processing", () => {
    const [member, system] = UsagePresenter.toView(report()).members

    expect(member).toMatchObject({ name: "Maria", isSystem: false })
    expect(system).toMatchObject({
      id: "system",
      name: "Document processing",
      email: null,
      isSystem: true,
    })
  })

  it("shows no latency when there were no calls", () => {
    const view = UsagePresenter.toView(
      report({ totals: { ...totals, calls: 0 } })
    )

    expect(view.stats[3].value).toBe("None")
    expect(view.hasCalls).toBe(false)
  })
})
