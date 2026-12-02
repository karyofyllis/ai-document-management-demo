import { beforeEach, describe, expect, it } from "vitest"
import { FakeWorkspaceRepository } from "@/domain/workspaces/testing/fakes"
import { RequireMember } from "@/domain/workspaces/use-cases/require-member.use-case"

describe("RequireMember", () => {
  let repo: FakeWorkspaceRepository
  let useCase: RequireMember

  beforeEach(() => {
    repo = new FakeWorkspaceRepository()
    useCase = new RequireMember(repo)

    repo.addMember("ws-1", "admin", "admin")
    repo.addMember("ws-1", "viewer", "viewer")
  })

  it("returns the member when the role is high enough", async () => {
    const member = await useCase.execute({
      workspaceId: "ws-1",
      userId: "admin",
      minRole: "member",
    })

    expect(member.role).toBe("admin")
  })

  it("rejects a lower role with 403", async () => {
    await expect(
      useCase.execute({
        workspaceId: "ws-1",
        userId: "viewer",
        minRole: "member",
      })
    ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" })
  })

  it("hides the workspace from non-members with 404", async () => {
    await expect(
      useCase.execute({
        workspaceId: "ws-1",
        userId: "stranger",
        minRole: "viewer",
      })
    ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" })
  })

  it("does not leak membership across workspaces", async () => {
    await expect(
      useCase.execute({
        workspaceId: "ws-2",
        userId: "admin",
        minRole: "viewer",
      })
    ).rejects.toMatchObject({ status: 404 })
  })
})
