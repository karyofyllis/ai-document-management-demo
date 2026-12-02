import { beforeEach, describe, expect, it } from "vitest"
import { makeAclFixture } from "@/domain/documents/testing/acl-fixture"
import { FakeDocumentRepository } from "@/domain/documents/testing/fakes"
import { RenameDocument } from "@/domain/documents/use-cases/rename-document.use-case"
import { makeActor } from "@/domain/workspaces/testing/fakes"

describe("RenameDocument", () => {
  let repo: FakeDocumentRepository
  let useCase: RenameDocument

  const rename = (userId: string, documentId: string, title: string) =>
    useCase.execute({
      actor: makeActor(userId),
      workspaceId: "ws-1",
      documentId,
      title,
    })

  const titleOf = async (id: string) => (await repo.findById("ws-1", id))?.title

  beforeEach(async () => {
    const fixture = await makeAclFixture()

    repo = fixture.repo
    useCase = new RenameDocument(fixture.allowedDocuments, repo)
  })

  it("lets the uploader and an admin rename, tidying the spaces", async () => {
    await rename("alice", "public-doc", "  Q3   invoice.pdf ")
    expect(await titleOf("public-doc")).toBe("Q3 invoice.pdf")

    await rename("admin", "secret-doc", "Salaries 2026.pdf")
    expect(await titleOf("secret-doc")).toBe("Salaries 2026.pdf")
  })

  it("gives 403 to a reader who cannot manage the document", async () => {
    await expect(rename("bob", "public-doc", "Mine.pdf")).rejects.toMatchObject(
      { status: 403 }
    )
    expect(await titleOf("public-doc")).toBe("public-doc.pdf")
  })

  it("gives 404 when the document is not readable or in another workspace", async () => {
    await expect(rename("bob", "secret-doc", "x")).rejects.toMatchObject({
      status: 404,
    })
    await expect(
      useCase.execute({
        actor: makeActor("mallory"),
        workspaceId: "ws-2",
        documentId: "public-doc",
        title: "x",
      })
    ).rejects.toMatchObject({ status: 404 })
  })

  it("does not let a viewer rename", async () => {
    await expect(rename("vera", "public-doc", "x")).rejects.toMatchObject({
      status: 403,
    })
  })

  it("rejects an empty or too long name", async () => {
    await expect(rename("alice", "public-doc", " \n ")).rejects.toMatchObject({
      status: 400,
    })
    await expect(
      rename("alice", "public-doc", "a".repeat(201))
    ).rejects.toMatchObject({ status: 400 })
  })
})
