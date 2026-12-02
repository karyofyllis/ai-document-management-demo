import { beforeEach, describe, expect, it } from "vitest"
import {
  MAX_PROCESSING_ATTEMPTS,
  TDocumentStatus,
} from "@/domain/documents/entities/document.entity"
import {
  FakeDocumentQueue,
  FakeDocumentRepository,
  FakeStorageGateway,
  makeSha,
} from "@/domain/documents/testing/fakes"
import { ReconcileDocuments } from "@/domain/documents/use-cases/reconcile-documents.use-case"

const now = new Date("2026-12-01T12:00:00Z")
const minutesAgo = (minutes: number) =>
  new Date(now.getTime() - minutes * 60_000)

describe("ReconcileDocuments", () => {
  let repo: FakeDocumentRepository
  let storage: FakeStorageGateway
  let queue: FakeDocumentQueue
  let useCase: ReconcileDocuments

  const addDocument = async (
    id: string,
    status: TDocumentStatus,
    updatedAt: Date
  ) => {
    const document = await repo.create({
      id,
      workspaceId: "ws-1",
      uploadedBy: "member",
      title: `${id}.pdf`,
      mimeType: "application/pdf",
      sizeBytes: 100,
      sha256: makeSha(id),
      r2Key: `ws/ws-1/docs/${id}/${id}.pdf`,
      folderId: null,
    })

    Object.assign(document, { status, updatedAt })

    return document
  }

  beforeEach(() => {
    repo = new FakeDocumentRepository()
    storage = new FakeStorageGateway()
    queue = new FakeDocumentQueue()
    useCase = new ReconcileDocuments(repo, storage, queue, 15)
  })

  it("requeues documents stuck in a processing step", async () => {
    await addDocument("a", "extracting", minutesAgo(20))
    await addDocument("b", "embedding", minutesAgo(16))
    await addDocument("c", "extracting", minutesAgo(5))
    await addDocument("d", "ready", minutesAgo(60))
    await addDocument("e", "failed", minutesAgo(60))

    const { requeued } = await useCase.execute({ now })

    expect(requeued).toEqual(["a", "b"])
    expect(queue.requeued.map((j) => j.documentId)).toEqual(["a", "b"])
  })

  it("requeues an uploaded document only when its file is stored", async () => {
    const stored = await addDocument("f", "uploaded", minutesAgo(30))
    const partial = await addDocument("g", "uploaded", minutesAgo(30))
    await addDocument("h", "uploaded", minutesAgo(30))

    storage.put(stored.r2Key, 100)
    storage.put(partial.r2Key, 40)

    const { requeued, deleted } = await useCase.execute({ now })

    expect(requeued).toEqual(["f"])
    expect(deleted).toEqual([])
  })

  it("deletes an upload whose file never arrived after a day", async () => {
    await addDocument("old", "uploaded", minutesAgo(25 * 60))
    await addDocument("young", "uploaded", minutesAgo(60))

    const { deleted } = await useCase.execute({ now })

    expect(deleted).toEqual(["old"])
    expect(await repo.findById("ws-1", "old")).toBeNull()
    expect(await repo.findById("ws-1", "young")).not.toBeNull()
  })

  it("marks a document failed once it used up its attempts", async () => {
    await addDocument("poison", "extracting", minutesAgo(20))
    repo.attempts.set("poison", MAX_PROCESSING_ATTEMPTS)

    const { requeued, failed } = await useCase.execute({ now })
    const document = await repo.findById("ws-1", "poison")

    expect(requeued).toEqual([])
    expect(failed).toEqual(["poison"])
    expect(document?.status).toBe("failed")
  })

  it("checks processing steps before abandoned uploads", async () => {
    await addDocument("upload", "uploaded", minutesAgo(90))
    await addDocument("stuck", "embedding", minutesAgo(20))

    const stuck = await repo.findStuck(minutesAgo(15))

    expect(stuck.map((d) => d.id)).toEqual(["stuck", "upload"])
  })
})
