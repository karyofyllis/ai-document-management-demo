import { beforeEach, describe, expect, it } from "vitest"
import {
  IDocumentGrant,
  MAX_DOCUMENT_GRANTS,
} from "@/domain/documents/entities/document-access.entity"
import { validateGrants } from "@/domain/documents/lib/validate-grants"
import { FakeWorkspaceRepository } from "@/domain/workspaces/testing/fakes"

const userGrant = (
  subjectId: string,
  access: IDocumentGrant["access"] = "read"
): IDocumentGrant => ({ subjectType: "user", subjectId, access })

const roleGrant = (subjectId: string): IDocumentGrant => ({
  subjectType: "role",
  subjectId,
  access: "read",
})

describe("validateGrants", () => {
  let repo: FakeWorkspaceRepository

  beforeEach(() => {
    repo = new FakeWorkspaceRepository()

    repo.addMember("ws-1", "alice", "member")
    repo.addMember("ws-1", "bob", "viewer")
    repo.addMember("ws-2", "mallory", "member")
  })

  it("accepts member and role grants", async () => {
    const grants = [userGrant("alice"), roleGrant("viewer")]

    expect(await validateGrants(repo, "ws-1", grants)).toEqual(grants)
  })

  it("keeps the last grant for a repeated subject", async () => {
    const grants = await validateGrants(repo, "ws-1", [
      userGrant("alice", "read"),
      userGrant("bob"),
      userGrant("alice", "manage"),
    ])

    expect(grants).toEqual([userGrant("alice", "manage"), userGrant("bob")])
  })

  it("treats a user and a role with the same id as different subjects", async () => {
    repo.addMember("ws-1", "member", "member")

    const grants = await validateGrants(repo, "ws-1", [
      userGrant("member"),
      roleGrant("member"),
    ])

    expect(grants).toHaveLength(2)
  })

  it("rejects an unknown role", async () => {
    await expect(
      validateGrants(repo, "ws-1", [roleGrant("superuser")])
    ).rejects.toMatchObject({ status: 400, message: "Unknown role" })
  })

  it("rejects sharing with someone outside the workspace", async () => {
    await expect(
      validateGrants(repo, "ws-1", [userGrant("mallory")])
    ).rejects.toMatchObject({ status: 400 })
  })

  it("rejects more grants than the limit, after removing duplicates", async () => {
    const tooMany = Array.from({ length: MAX_DOCUMENT_GRANTS + 1 }, (_, i) =>
      userGrant(`user-${i}`)
    )
    const duplicates = Array.from({ length: MAX_DOCUMENT_GRANTS + 1 }, () =>
      userGrant("alice")
    )

    await expect(validateGrants(repo, "ws-1", tooMany)).rejects.toMatchObject({
      status: 400,
      message: "Too many people and roles",
    })
    await expect(validateGrants(repo, "ws-1", duplicates)).resolves.toEqual([
      userGrant("alice"),
    ])
  })

  it("accepts an empty list", async () => {
    expect(await validateGrants(repo, "ws-1", [])).toEqual([])
  })
})
