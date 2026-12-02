import { beforeEach, describe, expect, it } from "vitest"
import { makeAclFixture } from "@/domain/documents/testing/acl-fixture"
import { FakeDocumentRepository } from "@/domain/documents/testing/fakes"
import { ListDocuments } from "@/domain/documents/use-cases/list-documents.use-case"
import { makeActor } from "@/domain/workspaces/testing/fakes"

describe("ListDocuments", () => {
  let repo: FakeDocumentRepository
  let useCase: ListDocuments

  const idsFor = async (userId: string) =>
    (
      await useCase.execute({ actor: makeActor(userId), workspaceId: "ws-1" })
    ).map((d) => d.id)

  beforeEach(async () => {
    const fixture = await makeAclFixture()

    repo = fixture.repo
    useCase = new ListDocuments(
      fixture.allowedDocuments,
      fixture.folderAccess,
      repo
    )
  })

  it("hides a restricted document from members and viewers", async () => {
    expect(await idsFor("bob")).toEqual(["public-doc"])
    expect(await idsFor("vera")).toEqual(["public-doc"])
  })

  it("shows it to the uploader, admins and owners", async () => {
    expect(await idsFor("alice")).toContain("secret-doc")
    expect(await idsFor("admin")).toContain("secret-doc")
    expect(await idsFor("owner")).toContain("secret-doc")
  })

  it("shows it to everyone covered by a role grant", async () => {
    await repo.updateSharing("ws-1", "secret-doc", "restricted", [
      { subjectType: "role", subjectId: "viewer", access: "read" },
    ])

    expect(await idsFor("vera")).toContain("secret-doc")
    expect(await idsFor("bob")).toContain("secret-doc")
  })

  it("flags which documents the reader can manage", async () => {
    const documents = await useCase.execute({
      actor: makeActor("alice"),
      workspaceId: "ws-1",
    })

    expect(documents.every((d) => d.canManage)).toBe(true)
    expect(
      (
        await useCase.execute({ actor: makeActor("bob"), workspaceId: "ws-1" })
      )[0].canManage
    ).toBe(false)
  })

  it("returns 404 for a non-member", async () => {
    await expect(
      useCase.execute({ actor: makeActor("mallory"), workspaceId: "ws-1" })
    ).rejects.toMatchObject({ status: 404 })
  })
})
