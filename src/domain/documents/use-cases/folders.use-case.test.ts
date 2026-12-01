import { beforeEach, describe, expect, it } from "vitest"
import { FakeRetriever, makeChunk } from "@/domain/ask/testing/fakes"
import { IDocumentGrant } from "@/domain/documents/entities/document-access.entity"
import { FolderAccess } from "@/domain/documents/lib/folder-access"
import { makeAclFixture } from "@/domain/documents/testing/acl-fixture"
import {
  FakeDocumentRepository,
  FakeFolderRepository,
  makeSha,
} from "@/domain/documents/testing/fakes"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { CreateFolder } from "@/domain/documents/use-cases/create-folder.use-case"
import { DeleteFolder } from "@/domain/documents/use-cases/delete-folder.use-case"
import { ListDocuments } from "@/domain/documents/use-cases/list-documents.use-case"
import { ListFolders } from "@/domain/documents/use-cases/list-folders.use-case"
import { MoveDocument } from "@/domain/documents/use-cases/move-document.use-case"
import { MoveFolder } from "@/domain/documents/use-cases/move-folder.use-case"
import { RenameFolder } from "@/domain/documents/use-cases/rename-folder.use-case"
import { ResetDocumentSharing } from "@/domain/documents/use-cases/reset-document-sharing.use-case"
import { ResetFolderSharing } from "@/domain/documents/use-cases/reset-folder-sharing.use-case"
import { UpdateDocumentSharing } from "@/domain/documents/use-cases/update-document-sharing.use-case"
import { UpdateFolderSharing } from "@/domain/documents/use-cases/update-folder-sharing.use-case"
import { makeActor } from "@/domain/workspaces/testing/fakes"

const readFor = (userId: string): IDocumentGrant => ({
  subjectType: "user",
  subjectId: userId,
  access: "read",
})

describe("folders", () => {
  let repo: FakeDocumentRepository
  let folderRepo: FakeFolderRepository
  let allowedDocuments: AllowedDocuments
  let folderAccess: FolderAccess
  let createFolder: CreateFolder
  let renameFolder: RenameFolder
  let moveFolder: MoveFolder
  let deleteFolder: DeleteFolder
  let listFolders: ListFolders
  let listDocuments: ListDocuments
  let shareFolder: UpdateFolderSharing
  let resetFolder: ResetFolderSharing
  let shareDocument: UpdateDocumentSharing
  let resetDocument: ResetDocumentSharing
  let moveDocument: MoveDocument
  let seq = 0

  const create = async (
    userId: string,
    name: string,
    parentId: string | null = null
  ) => await createFolder.execute(makeActor(userId), "ws-1", { name, parentId })

  const restrict = async (folderId: string, grants: IDocumentGrant[] = []) =>
    await shareFolder.execute(makeActor("alice"), "ws-1", folderId, {
      visibility: "restricted",
      grants,
    })

  const addDocument = async (id: string, folderId: string | null) => {
    seq += 1

    return await repo.create({
      id,
      workspaceId: "ws-1",
      uploadedBy: "alice",
      title: `${id}.pdf`,
      mimeType: "application/pdf",
      sizeBytes: 500,
      sha256: makeSha(`f${seq}`),
      r2Key: `ws/ws-1/docs/${id}/${id}.pdf`,
      folderId,
    })
  }

  const documentIds = async (userId: string, folderId: string | null) =>
    (await listDocuments.execute(makeActor(userId), "ws-1", folderId)).map(
      (d) => d.id
    )

  const folderNames = async (userId: string) =>
    (await listFolders.execute(makeActor(userId), "ws-1"))
      .map((f) => f.name)
      .toSorted()

  beforeEach(async () => {
    const fixture = await makeAclFixture()

    repo = fixture.repo
    folderRepo = fixture.folderRepo
    allowedDocuments = fixture.allowedDocuments
    folderAccess = fixture.folderAccess
    createFolder = new CreateFolder(allowedDocuments, folderAccess, folderRepo)
    renameFolder = new RenameFolder(allowedDocuments, folderAccess, folderRepo)
    moveFolder = new MoveFolder(allowedDocuments, folderAccess, folderRepo)
    deleteFolder = new DeleteFolder(allowedDocuments, folderAccess, folderRepo)
    listFolders = new ListFolders(allowedDocuments, folderAccess)
    listDocuments = new ListDocuments(allowedDocuments, folderAccess, repo)
    shareFolder = new UpdateFolderSharing(
      allowedDocuments,
      folderAccess,
      folderRepo,
      fixture.workspaceRepo
    )
    resetFolder = new ResetFolderSharing(
      allowedDocuments,
      folderAccess,
      folderRepo
    )
    shareDocument = new UpdateDocumentSharing(
      allowedDocuments,
      repo,
      fixture.workspaceRepo
    )
    resetDocument = new ResetDocumentSharing(allowedDocuments, repo)
    moveDocument = new MoveDocument(allowedDocuments, folderAccess, repo)
  })

  it("lets a member create nested folders but not a viewer", async () => {
    const hr = await create("alice", "HR")
    const contracts = await create("alice", " Contracts ", hr.id)

    expect(contracts).toMatchObject({
      name: "Contracts",
      parentId: hr.id,
      inheritsAcl: true,
    })
    await expect(create("vera", "Mine")).rejects.toMatchObject({ status: 403 })
  })

  it("rejects a duplicate name among siblings, ignoring case", async () => {
    await create("alice", "HR")

    await expect(create("bob", "hr")).rejects.toMatchObject({ status: 409 })
  })

  it("hides a restricted folder and everything that inherits from it", async () => {
    const hr = await create("alice", "HR")
    const contracts = await create("alice", "Contracts", hr.id)
    await addDocument("hr-doc", hr.id)
    await addDocument("contract-doc", contracts.id)

    await restrict(hr.id)

    expect(await folderNames("bob")).toEqual([])
    await expect(documentIds("bob", hr.id)).rejects.toMatchObject({
      status: 404,
    })
    expect(await folderNames("alice")).toEqual(["Contracts", "HR"])
    expect(await documentIds("alice", contracts.id)).toEqual(["contract-doc"])
  })

  it("a grant on the folder reveals all inheriting content", async () => {
    const hr = await create("alice", "HR")
    const contracts = await create("alice", "Contracts", hr.id)
    await addDocument("contract-doc", contracts.id)

    await restrict(hr.id, [readFor("bob")])

    expect(await folderNames("bob")).toEqual(["Contracts", "HR"])
    expect(await documentIds("bob", contracts.id)).toEqual(["contract-doc"])
    expect(await documentIds("vera", null)).toEqual(["public-doc"])
  })

  it("keeps a document's own sharing when the folder changes, until reset", async () => {
    const hr = await create("alice", "HR")
    await addDocument("hr-doc", hr.id)
    await shareDocument.execute(makeActor("alice"), "ws-1", "hr-doc", {
      visibility: "restricted",
      grants: [readFor("bob")],
    })

    await restrict(hr.id)

    expect(await documentIds("bob", hr.id)).toEqual(["hr-doc"])
    expect(await documentIds("vera", null)).not.toContain("hr-doc")

    await resetDocument.execute(makeActor("alice"), "ws-1", "hr-doc")

    await expect(documentIds("bob", hr.id)).rejects.toMatchObject({
      status: 404,
    })
  })

  it("shows the path to a shared document, and only that document", async () => {
    const hr = await create("alice", "HR")
    const contracts = await create("alice", "Contracts", hr.id)
    await addDocument("hidden-doc", contracts.id)
    await addDocument("shared-doc", contracts.id)
    await restrict(hr.id)
    await shareDocument.execute(makeActor("alice"), "ws-1", "shared-doc", {
      visibility: "restricted",
      grants: [readFor("bob")],
    })

    const folders = await listFolders.execute(makeActor("bob"), "ws-1")

    expect(folders.map((f) => [f.name, f.canRead])).toEqual([
      ["HR", false],
      ["Contracts", false],
    ])
    expect(await documentIds("bob", hr.id)).toEqual([])
    expect(await documentIds("bob", contracts.id)).toEqual(["shared-doc"])
  })

  it("a subfolder with its own sharing stops the cascade, until reset", async () => {
    const hr = await create("alice", "HR")
    const open = await create("alice", "Open", hr.id)
    await addDocument("open-doc", open.id)
    await shareFolder.execute(makeActor("alice"), "ws-1", open.id, {
      visibility: "workspace",
      grants: [],
    })

    await restrict(hr.id)

    expect(await documentIds("bob", open.id)).toEqual(["open-doc"])

    await resetFolder.execute(makeActor("alice"), "ws-1", open.id)

    await expect(documentIds("bob", open.id)).rejects.toMatchObject({
      status: 404,
    })
  })

  it("moving a document into a restricted folder takes its access", async () => {
    const hr = await create("alice", "HR")
    await restrict(hr.id)

    await moveDocument.execute(makeActor("alice"), "ws-1", "public-doc", hr.id)

    expect(await documentIds("bob", null)).toEqual([])
    expect(await documentIds("alice", hr.id)).toEqual(["public-doc"])

    await moveDocument.execute(makeActor("alice"), "ws-1", "public-doc", null)

    expect(await documentIds("bob", null)).toEqual([])
  })

  it("keeps custom sharing when a document moves into a folder", async () => {
    const team = await create("alice", "Team")

    await moveDocument.execute(
      makeActor("alice"),
      "ws-1",
      "secret-doc",
      team.id
    )

    expect(await documentIds("bob", team.id)).toEqual([])
    expect(await documentIds("alice", team.id)).toEqual(["secret-doc"])
  })

  it("only lets people who can add to a folder move things into it", async () => {
    const hr = await create("alice", "HR")
    await restrict(hr.id, [readFor("bob")])
    await addDocument("bob-doc", null)
    await shareDocument.execute(makeActor("alice"), "ws-1", "bob-doc", {
      visibility: "workspace",
      grants: [{ subjectType: "user", subjectId: "bob", access: "manage" }],
    })

    await expect(
      moveDocument.execute(makeActor("bob"), "ws-1", "bob-doc", hr.id)
    ).rejects.toMatchObject({ status: 403 })
    await expect(
      moveDocument.execute(makeActor("vera"), "ws-1", "public-doc", hr.id)
    ).rejects.toMatchObject({ status: 403 })
  })

  it("moves an inheriting folder with its content to the new parent's access", async () => {
    const hr = await create("alice", "HR")
    const team = await create("alice", "Team")
    const sub = await create("alice", "Sub", team.id)
    await addDocument("sub-doc", sub.id)
    await restrict(hr.id)

    await moveFolder.execute(makeActor("alice"), "ws-1", team.id, hr.id)

    expect(await folderNames("bob")).toEqual([])
    expect(await documentIds("alice", sub.id)).toEqual(["sub-doc"])
  })

  it("rejects moving a folder into itself or below itself", async () => {
    const a = await create("alice", "A")
    const b = await create("alice", "B", a.id)

    await expect(
      moveFolder.execute(makeActor("alice"), "ws-1", a.id, b.id)
    ).rejects.toMatchObject({ status: 400 })
    await expect(
      moveFolder.execute(makeActor("alice"), "ws-1", a.id, a.id)
    ).rejects.toMatchObject({ status: 400 })
  })

  it("limits folders to 10 levels", async () => {
    let parentId: string | null = null

    for (let level = 1; level <= 10; level += 1) {
      parentId = (await create("alice", `L${level}`, parentId)).id
    }

    await expect(create("alice", "L11", parentId)).rejects.toMatchObject({
      status: 400,
    })
  })

  it("deletes only empty folders, counting documents the user cannot see", async () => {
    const hr = await create("bob", "HR")
    await addDocument("alice-secret", hr.id)
    await shareDocument.execute(makeActor("alice"), "ws-1", "alice-secret", {
      visibility: "restricted",
      grants: [],
    })

    await expect(
      deleteFolder.execute(makeActor("bob"), "ws-1", hr.id)
    ).rejects.toMatchObject({ status: 409 })

    const empty = await create("bob", "Empty")
    await deleteFolder.execute(makeActor("bob"), "ws-1", empty.id)

    expect(await folderNames("bob")).toEqual(["HR"])
  })

  it("lets only managers rename, and returns 404 across workspaces", async () => {
    const hr = await create("alice", "HR")

    await expect(
      renameFolder.execute(makeActor("bob"), "ws-1", hr.id, "People")
    ).rejects.toMatchObject({ status: 403 })
    await expect(
      renameFolder.execute(makeActor("mallory"), "ws-1", hr.id, "People")
    ).rejects.toMatchObject({ status: 404 })
    await expect(
      listDocuments.execute(makeActor("bob"), "ws-1", "not-a-uuid")
    ).rejects.toMatchObject({ status: 404 })

    await renameFolder.execute(makeActor("alice"), "ws-1", hr.id, "People")

    expect(await folderNames("bob")).toEqual(["People"])
  })

  it("keeps a restricted folder's documents out of Ask retrieval", async () => {
    const hr = await create("alice", "HR")
    await addDocument("hr-doc", hr.id)
    const retriever = new FakeRetriever(repo)
    retriever.chunks = [makeChunk("hr-doc", 0, "Salaries are reviewed in May.")]

    await restrict(hr.id)

    const bob = {
      workspaceId: "ws-1",
      userId: "bob",
      role: "member" as const,
      seesAll: false,
    }
    const alice = {
      workspaceId: "ws-1",
      userId: "alice",
      role: "member" as const,
      seesAll: false,
    }

    expect(await retriever.textSearch(bob, "salaries", 5)).toEqual([])
    expect(await retriever.textSearch(alice, "salaries", 5)).toHaveLength(1)
  })
})
