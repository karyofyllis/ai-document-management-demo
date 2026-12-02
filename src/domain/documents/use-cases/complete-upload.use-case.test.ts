import { beforeEach, describe, expect, it } from "vitest"
import { IDocument } from "@/domain/documents/entities/document.entity"
import {
  FakeDocumentQueue,
  FakeDocumentRepository,
  FakeStorageGateway,
  makeSha,
} from "@/domain/documents/testing/fakes"
import { CompleteUpload } from "@/domain/documents/use-cases/complete-upload.use-case"
import {
  FakeWorkspaceRepository,
  makeActor,
} from "@/domain/workspaces/testing/fakes"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { RequireMember } from "@/domain/workspaces/use-cases/require-member.use-case"

describe("CompleteUpload", () => {
  let repo: FakeDocumentRepository
  let storage: FakeStorageGateway
  let queue: FakeDocumentQueue
  let useCase: CompleteUpload
  let document: IDocument

  beforeEach(async () => {
    const workspaceRepo = new FakeWorkspaceRepository()

    repo = new FakeDocumentRepository()
    storage = new FakeStorageGateway()
    queue = new FakeDocumentQueue()
    useCase = new CompleteUpload(
      new AllowedDocuments(new RequireMember(workspaceRepo)),
      repo,
      storage,
      queue
    )

    workspaceRepo.addMember("ws-1", "member", "member")
    workspaceRepo.addMember("ws-1", "viewer", "viewer")
    workspaceRepo.addMember("ws-2", "member", "member")

    document = await repo.create({
      id: "doc-1",
      workspaceId: "ws-1",
      uploadedBy: "member",
      title: "Contract.pdf",
      mimeType: "application/pdf",
      sizeBytes: 500,
      sha256: makeSha("a"),
      r2Key: "ws/ws-1/docs/doc-1/Contract.pdf",
      folderId: null,
    })
  })

  it("enqueues processing once the object is stored", async () => {
    storage.put(document.r2Key, 500)

    await useCase.execute({
      actor: makeActor("member"),
      workspaceId: "ws-1",
      documentId: "doc-1",
    })
    await useCase.execute({
      actor: makeActor("member"),
      workspaceId: "ws-1",
      documentId: "doc-1",
    })

    expect([...queue.jobs.values()]).toEqual([
      { documentId: "doc-1", workspaceId: "ws-1" },
    ])
  })

  it("fails when the object is missing", async () => {
    await expect(
      useCase.execute({
        actor: makeActor("member"),
        workspaceId: "ws-1",
        documentId: "doc-1",
      })
    ).rejects.toMatchObject({ status: 409 })

    expect(queue.jobs.size).toBe(0)
  })

  it("fails when the stored size differs", async () => {
    storage.put(document.r2Key, 499)

    await expect(
      useCase.execute({
        actor: makeActor("member"),
        workspaceId: "ws-1",
        documentId: "doc-1",
      })
    ).rejects.toMatchObject({ status: 400 })
  })

  it("forbids a viewer", async () => {
    storage.put(document.r2Key, 500)

    await expect(
      useCase.execute({
        actor: makeActor("viewer"),
        workspaceId: "ws-1",
        documentId: "doc-1",
      })
    ).rejects.toMatchObject({ status: 403 })
  })

  it("returns 404 for a document of another workspace", async () => {
    storage.put(document.r2Key, 500)

    await expect(
      useCase.execute({
        actor: makeActor("member"),
        workspaceId: "ws-2",
        documentId: "doc-1",
      })
    ).rejects.toMatchObject({ status: 404 })
  })
})
