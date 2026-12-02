import { beforeEach, describe, expect, it } from "vitest"
import {
  FakeInvitationRepository,
  makeActor,
} from "@/domain/workspaces/testing/fakes"
import { AcceptInvitation } from "@/domain/workspaces/use-cases/accept-invitation.use-case"
import { GetInvitation } from "@/domain/workspaces/use-cases/get-invitation.use-case"

describe("AcceptInvitation", () => {
  let invitationRepo: FakeInvitationRepository
  let useCase: AcceptInvitation

  beforeEach(async () => {
    invitationRepo = new FakeInvitationRepository()
    useCase = new AcceptInvitation(
      new GetInvitation(invitationRepo),
      invitationRepo
    )

    await invitationRepo.create({
      workspaceId: "ws-1",
      email: "bob@example.com",
      role: "viewer",
      inviterId: "owner",
      expiresAt: new Date(Date.now() + 60_000),
    })
  })

  it("adds the invited user to the workspace", async () => {
    const result = await useCase.execute({
      actor: makeActor("bob"),
      invitationId: "inv-1",
    })

    expect(result.workspaceId).toBe("ws-1")
    expect(invitationRepo.accepted).toEqual([
      { invitationId: "inv-1", userId: "bob" },
    ])
  })

  it("returns 404 for someone else's invitation", async () => {
    await expect(
      useCase.execute({ actor: makeActor("eve"), invitationId: "inv-1" })
    ).rejects.toMatchObject({ status: 404 })

    expect(invitationRepo.accepted).toHaveLength(0)
  })

  it("returns 404 for an expired invitation", async () => {
    invitationRepo.invitations[0].expiresAt = new Date(Date.now() - 1)

    await expect(
      useCase.execute({ actor: makeActor("bob"), invitationId: "inv-1" })
    ).rejects.toMatchObject({ status: 404 })
  })

  it("returns 404 for an already accepted invitation", async () => {
    invitationRepo.invitations[0].status = "accepted"

    await expect(
      useCase.execute({ actor: makeActor("bob"), invitationId: "inv-1" })
    ).rejects.toMatchObject({ status: 404 })
  })
})
