import { beforeEach, describe, expect, it } from "vitest"
import { makeAclFixture } from "@/domain/documents/testing/acl-fixture"
import {
  FakeDocumentRepository,
  FakeStorageGateway,
} from "@/domain/documents/testing/fakes"
import { GetDownloadUrl } from "@/domain/documents/use-cases/get-download-url.use-case"
import { makeActor } from "@/domain/workspaces/testing/fakes"

describe("GetDownloadUrl", () => {
  let repo: FakeDocumentRepository
  let useCase: GetDownloadUrl

  beforeEach(async () => {
    const fixture = await makeAclFixture()

    repo = fixture.repo
    useCase = new GetDownloadUrl(
      fixture.allowedDocuments,
      repo,
      new FakeStorageGateway()
    )
  })

  it("lets a viewer download a workspace document", async () => {
    const url = await useCase.execute({
      actor: makeActor("vera"),
      workspaceId: "ws-1",
      documentId: "public-doc",
    })

    expect(url).toContain("ws/ws-1/docs/public-doc")
  })

  it("lets the uploader and an admin download a restricted document", async () => {
    await expect(
      useCase.execute({
        actor: makeActor("alice"),
        workspaceId: "ws-1",
        documentId: "secret-doc",
      })
    ).resolves.toContain("secret-doc")
    await expect(
      useCase.execute({
        actor: makeActor("admin"),
        workspaceId: "ws-1",
        documentId: "secret-doc",
      })
    ).resolves.toContain("secret-doc")
  })

  it("returns 404 for a restricted document that was not shared", async () => {
    await expect(
      useCase.execute({
        actor: makeActor("bob"),
        workspaceId: "ws-1",
        documentId: "secret-doc",
      })
    ).rejects.toMatchObject({ status: 404 })
  })

  it("allows a member once the document is shared with them", async () => {
    await repo.updateSharing("ws-1", "secret-doc", "restricted", [
      { subjectType: "user", subjectId: "bob", access: "read" },
    ])

    await expect(
      useCase.execute({
        actor: makeActor("bob"),
        workspaceId: "ws-1",
        documentId: "secret-doc",
      })
    ).resolves.toContain("secret-doc")
  })

  it("returns 404 through another workspace", async () => {
    await expect(
      useCase.execute({
        actor: makeActor("mallory"),
        workspaceId: "ws-2",
        documentId: "public-doc",
      })
    ).rejects.toMatchObject({ status: 404 })
  })

  it("returns 404 for a non-member", async () => {
    await expect(
      useCase.execute({
        actor: makeActor("stranger"),
        workspaceId: "ws-1",
        documentId: "public-doc",
      })
    ).rejects.toMatchObject({ status: 404 })
  })
})
