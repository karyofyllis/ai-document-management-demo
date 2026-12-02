import { beforeEach, describe, expect, it } from "vitest"
import {
  FakeInvitationRepository,
  FakeWorkspaceRepository,
  makeActor,
} from "@/domain/workspaces/testing/fakes"
import { InviteMember } from "@/domain/workspaces/use-cases/invite-member.use-case"
import { RequireMember } from "@/domain/workspaces/use-cases/require-member.use-case"

describe("InviteMember", () => {
  let repo: FakeWorkspaceRepository
  let invitationRepo: FakeInvitationRepository
  let useCase: InviteMember

  beforeEach(() => {
    repo = new FakeWorkspaceRepository()
    invitationRepo = new FakeInvitationRepository()
    useCase = new InviteMember(new RequireMember(repo), repo, invitationRepo)

    repo.addMember("ws-1", "owner", "owner")
    repo.addMember("ws-1", "admin", "admin")
    repo.addMember("ws-1", "member", "member")
    repo.addMember("ws-1", "viewer", "viewer")
  })

  it("lets an admin invite a viewer", async () => {
    const invitation = await useCase.execute({
      actor: makeActor("admin"),
      workspaceId: "ws-1",
      request: {
        email: " New@Example.com ",
        role: "viewer",
      },
    })

    expect(invitation.email).toBe("new@example.com")
    expect(invitation.role).toBe("viewer")
    expect(invitation.expiresAt.getTime()).toBeGreaterThan(Date.now())
  })

  it("lets only the owner invite an admin", async () => {
    await expect(
      useCase.execute({
        actor: makeActor("admin"),
        workspaceId: "ws-1",
        request: {
          email: "a@example.com",
          role: "admin",
        },
      })
    ).rejects.toMatchObject({ status: 403 })

    const invitation = await useCase.execute({
      actor: makeActor("owner"),
      workspaceId: "ws-1",
      request: {
        email: "a@example.com",
        role: "admin",
      },
    })

    expect(invitation.role).toBe("admin")
  })

  it.each(["member", "viewer"])("forbids a %s from inviting", async (role) => {
    await expect(
      useCase.execute({
        actor: makeActor(role),
        workspaceId: "ws-1",
        request: {
          email: "x@example.com",
          role: "viewer",
        },
      })
    ).rejects.toMatchObject({ status: 403 })

    expect(invitationRepo.invitations).toHaveLength(0)
  })

  it("returns 404 for a non-member", async () => {
    await expect(
      useCase.execute({
        actor: makeActor("stranger"),
        workspaceId: "ws-1",
        request: {
          email: "x@example.com",
          role: "viewer",
        },
      })
    ).rejects.toMatchObject({ status: 404 })
  })

  it("rejects inviting an existing member", async () => {
    await expect(
      useCase.execute({
        actor: makeActor("owner"),
        workspaceId: "ws-1",
        request: {
          email: "viewer@example.com",
          role: "member",
        },
      })
    ).rejects.toMatchObject({ status: 409 })
  })
})
