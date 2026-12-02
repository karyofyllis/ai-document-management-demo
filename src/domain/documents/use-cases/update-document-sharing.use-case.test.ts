import { beforeEach, describe, expect, it } from "vitest"
import { IDocumentGrant } from "@/domain/documents/entities/document-access.entity"
import { makeAclFixture } from "@/domain/documents/testing/acl-fixture"
import { FakeDocumentRepository } from "@/domain/documents/testing/fakes"
import { GetDocumentSharing } from "@/domain/documents/use-cases/get-document-sharing.use-case"
import { UpdateDocumentSharing } from "@/domain/documents/use-cases/update-document-sharing.use-case"
import { makeActor } from "@/domain/workspaces/testing/fakes"

const readFor = (subjectId: string): IDocumentGrant => ({
  subjectType: "user",
  subjectId,
  access: "read",
})

describe("UpdateDocumentSharing", () => {
  let repo: FakeDocumentRepository
  let useCase: UpdateDocumentSharing
  let getSharing: GetDocumentSharing

  beforeEach(async () => {
    const fixture = await makeAclFixture()

    repo = fixture.repo
    useCase = new UpdateDocumentSharing(
      fixture.allowedDocuments,
      repo,
      fixture.workspaceRepo
    )
    getSharing = new GetDocumentSharing(
      fixture.allowedDocuments,
      repo,
      fixture.folderRepo
    )
  })

  it("lets the uploader restrict a document and share it", async () => {
    await useCase.execute({
      actor: makeActor("alice"),
      workspaceId: "ws-1",
      documentId: "public-doc",
      request: {
        visibility: "restricted",
        grants: [readFor("bob")],
      },
    })

    const sharing = await getSharing.execute({
      actor: makeActor("alice"),
      workspaceId: "ws-1",
      documentId: "public-doc",
    })

    expect(sharing.visibility).toBe("restricted")
    expect(sharing.grants).toEqual([readFor("bob")])
  })

  it("replaces the previous grants", async () => {
    const share = (grants: IDocumentGrant[]) =>
      useCase.execute({
        actor: makeActor("alice"),
        workspaceId: "ws-1",
        documentId: "secret-doc",
        request: {
          visibility: "restricted",
          grants,
        },
      })

    await share([readFor("bob")])
    await share([readFor("vera"), readFor("vera")])

    expect(repo.grants.get("secret-doc")).toEqual([readFor("vera")])
  })

  it("lets a user with a manage grant share", async () => {
    await repo.updateSharing("ws-1", "secret-doc", "restricted", [
      { subjectType: "user", subjectId: "bob", access: "manage" },
    ])

    await expect(
      useCase.execute({
        actor: makeActor("bob"),
        workspaceId: "ws-1",
        documentId: "secret-doc",
        request: {
          visibility: "workspace",
          grants: [],
        },
      })
    ).resolves.toBeUndefined()
  })

  it("returns 403 to a reader without manage access", async () => {
    await expect(
      useCase.execute({
        actor: makeActor("bob"),
        workspaceId: "ws-1",
        documentId: "public-doc",
        request: {
          visibility: "restricted",
          grants: [],
        },
      })
    ).rejects.toMatchObject({ status: 403 })
    await expect(
      getSharing.execute({
        actor: makeActor("bob"),
        workspaceId: "ws-1",
        documentId: "public-doc",
      })
    ).rejects.toMatchObject({ status: 403 })
  })

  it("returns 404 to a member who cannot read the document", async () => {
    await expect(
      useCase.execute({
        actor: makeActor("bob"),
        workspaceId: "ws-1",
        documentId: "secret-doc",
        request: {
          visibility: "workspace",
          grants: [],
        },
      })
    ).rejects.toMatchObject({ status: 404 })
  })

  it("rejects users outside the workspace and unknown roles", async () => {
    await expect(
      useCase.execute({
        actor: makeActor("alice"),
        workspaceId: "ws-1",
        documentId: "secret-doc",
        request: {
          visibility: "restricted",
          grants: [readFor("mallory")],
        },
      })
    ).rejects.toMatchObject({ status: 400 })
    await expect(
      useCase.execute({
        actor: makeActor("alice"),
        workspaceId: "ws-1",
        documentId: "secret-doc",
        request: {
          visibility: "restricted",
          grants: [{ subjectType: "role", subjectId: "root", access: "read" }],
        },
      })
    ).rejects.toMatchObject({ status: 400 })
  })
})
