import { beforeEach, describe, expect, it } from "vitest"
import { IDocumentGrant } from "@/domain/documents/entities/document-access.entity"
import { makeAclFixture } from "@/domain/documents/testing/acl-fixture"
import { CreateFolder } from "@/domain/documents/use-cases/create-folder.use-case"
import { GetFolderSharing } from "@/domain/documents/use-cases/get-folder-sharing.use-case"
import { UpdateFolderSharing } from "@/domain/documents/use-cases/update-folder-sharing.use-case"
import { makeActor } from "@/domain/workspaces/testing/fakes"

const readFor = (subjectId: string): IDocumentGrant => ({
  subjectType: "user",
  subjectId,
  access: "read",
})

describe("GetFolderSharing", () => {
  let useCase: GetFolderSharing
  let createFolder: CreateFolder
  let shareFolder: UpdateFolderSharing

  const create = async (name: string, parentId: string | null = null) =>
    await createFolder.execute({
      actor: makeActor("alice"),
      workspaceId: "ws-1",
      request: { name, parentId },
    })

  beforeEach(async () => {
    const fixture = await makeAclFixture()

    useCase = new GetFolderSharing(
      fixture.allowedDocuments,
      fixture.folderAccess,
      fixture.folderRepo
    )
    createFolder = new CreateFolder(
      fixture.allowedDocuments,
      fixture.folderAccess,
      fixture.folderRepo
    )
    shareFolder = new UpdateFolderSharing(
      fixture.allowedDocuments,
      fixture.folderAccess,
      fixture.folderRepo,
      fixture.workspaceRepo
    )
  })

  it("returns a root folder's sharing with no parent", async () => {
    const hr = await create("HR")

    const sharing = await useCase.execute({
      actor: makeActor("alice"),
      workspaceId: "ws-1",
      id: hr.id,
    })

    expect(sharing).toEqual({
      folderId: hr.id,
      name: "HR",
      createdBy: "alice",
      visibility: "workspace",
      grants: [],
      inheritsAcl: hr.inheritsAcl,
      parentName: null,
    })
  })

  it("returns the grants and the parent's name for a subfolder", async () => {
    const hr = await create("HR")
    const contracts = await create("Contracts", hr.id)

    await shareFolder.execute({
      actor: makeActor("alice"),
      workspaceId: "ws-1",
      id: hr.id,
      request: {
        visibility: "restricted",
        grants: [readFor("bob")],
      },
    })

    const sharing = await useCase.execute({
      actor: makeActor("alice"),
      workspaceId: "ws-1",
      id: contracts.id,
    })

    expect(sharing).toMatchObject({
      visibility: "restricted",
      grants: [readFor("bob")],
      inheritsAcl: true,
      parentName: "HR",
    })
  })

  it("lets an admin read the sharing of any folder", async () => {
    const hr = await create("HR")

    await expect(
      useCase.execute({
        actor: makeActor("admin"),
        workspaceId: "ws-1",
        id: hr.id,
      })
    ).resolves.toMatchObject({ folderId: hr.id })
  })

  it("rejects a member who can read but not manage with 403", async () => {
    const hr = await create("HR")

    await expect(
      useCase.execute({
        actor: makeActor("bob"),
        workspaceId: "ws-1",
        id: hr.id,
      })
    ).rejects.toMatchObject({ status: 403 })
  })

  it("hides a restricted folder from someone without access with 404", async () => {
    const hr = await create("HR")

    await shareFolder.execute({
      actor: makeActor("alice"),
      workspaceId: "ws-1",
      id: hr.id,
      request: {
        visibility: "restricted",
        grants: [],
      },
    })

    await expect(
      useCase.execute({
        actor: makeActor("bob"),
        workspaceId: "ws-1",
        id: hr.id,
      })
    ).rejects.toMatchObject({ status: 404 })
  })

  it("returns 404 for a malformed or unknown id", async () => {
    await expect(
      useCase.execute({
        actor: makeActor("alice"),
        workspaceId: "ws-1",
        id: "not-a-uuid",
      })
    ).rejects.toMatchObject({ status: 404 })
    await expect(
      useCase.execute({
        actor: makeActor("alice"),
        workspaceId: "ws-1",
        id: "00000000-0000-4000-8000-000000000000",
      })
    ).rejects.toMatchObject({ status: 404 })
  })

  it("hides the workspace from non-members with 404", async () => {
    const hr = await create("HR")

    await expect(
      useCase.execute({
        actor: makeActor("mallory"),
        workspaceId: "ws-1",
        id: hr.id,
      })
    ).rejects.toMatchObject({ status: 404 })
  })
})
