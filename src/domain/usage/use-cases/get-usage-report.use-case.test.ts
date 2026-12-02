import { beforeEach, describe, expect, it } from "vitest"
import { FakeUsageReportRepository } from "@/domain/usage/testing/fakes"
import { GetUsageReport } from "@/domain/usage/use-cases/get-usage-report.use-case"
import {
  FakeWorkspaceRepository,
  makeActor,
} from "@/domain/workspaces/testing/fakes"
import { RequireMember } from "@/domain/workspaces/use-cases/require-member.use-case"

const NOW = new Date("2026-12-02T15:30:00Z")

describe("GetUsageReport", () => {
  let workspaces: FakeWorkspaceRepository
  let repo: FakeUsageReportRepository
  let useCase: GetUsageReport

  beforeEach(() => {
    workspaces = new FakeWorkspaceRepository()
    repo = new FakeUsageReportRepository()
    useCase = new GetUsageReport(new RequireMember(workspaces), repo)

    workspaces.addMember("ws-1", "owner", "owner")
    workspaces.addMember("ws-1", "admin", "admin")
    workspaces.addMember("ws-1", "member", "member")
    workspaces.addMember("ws-1", "viewer", "viewer")
  })

  it.each(["owner", "admin"])("lets an %s read the report", async (role) => {
    const report = await useCase.execute({
      actor: makeActor(role),
      workspaceId: "ws-1",
      range: 30,
      now: NOW,
    })

    expect(report.range).toBe(30)
    expect(repo.queries).toHaveLength(4)
    expect(repo.queries.every((q) => q.workspaceId === "ws-1")).toBe(true)
  })

  it.each(["member", "viewer"])("rejects a %s with 403", async (role) => {
    await expect(
      useCase.execute({
        actor: makeActor(role),
        workspaceId: "ws-1",
        range: 30,
        now: NOW,
      })
    ).rejects.toMatchObject({ status: 403 })
    expect(repo.queries).toHaveLength(0)
  })

  it("hides the workspace from non-members with 404", async () => {
    await expect(
      useCase.execute({
        actor: makeActor("stranger"),
        workspaceId: "ws-1",
        range: 30,
        now: NOW,
      })
    ).rejects.toMatchObject({ status: 404 })
  })

  it.each([
    [7, "2026-11-26T00:00:00.000Z"],
    [30, "2026-11-03T00:00:00.000Z"],
    [90, "2026-09-04T00:00:00.000Z"],
  ] as const)("starts a %i-day range at UTC midnight", async (range, from) => {
    const report = await useCase.execute({
      actor: makeActor("owner"),
      workspaceId: "ws-1",
      range,
      now: NOW,
    })

    expect(report.from.toISOString()).toBe(from)
    expect(repo.queries[0].from.toISOString()).toBe(from)
    expect(report.days).toHaveLength(range)
    expect(report.days.at(-1)?.day).toBe("2026-12-02")
  })

  it("fills days without calls with zeros", async () => {
    repo.dailyResult = [
      { day: "2026-11-28", calls: 3, embedCostUsd: 0.01, chatCostUsd: 0.2 },
    ]

    const report = await useCase.execute({
      actor: makeActor("owner"),
      workspaceId: "ws-1",
      range: 7,
      now: NOW,
    })

    expect(report.days.map((d) => d.day)).toEqual([
      "2026-11-26",
      "2026-11-27",
      "2026-11-28",
      "2026-11-29",
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
    ])
    expect(report.days[2]).toEqual(repo.dailyResult[0])
    expect(report.days[0]).toEqual({
      day: "2026-11-26",
      calls: 0,
      embedCostUsd: 0,
      chatCostUsd: 0,
    })
  })
})
