import { beforeEach, describe, expect, it } from "vitest"
import { makeAclFixture } from "@/domain/documents/testing/acl-fixture"
import {
  FakeDocumentRepository,
  FakeStorageGateway,
  FakeThumbnailGateway,
  makeSha,
} from "@/domain/documents/testing/fakes"
import { BackfillThumbnails } from "@/domain/documents/use-cases/backfill-thumbnails.use-case"
import {
  GenerateThumbnail,
  thumbnailKeyOf,
} from "@/domain/documents/use-cases/generate-thumbnail.use-case"
import { GetThumbnail } from "@/domain/documents/use-cases/get-thumbnail.use-case"
import { makeActor } from "@/domain/workspaces/testing/fakes"

const addDocument = async (
  repo: FakeDocumentRepository,
  storage: FakeStorageGateway,
  id: string,
  mimeType: string
) => {
  const r2Key = `ws/ws-1/docs/${id}/file`

  storage.put(r2Key, 100)

  return await repo.create({
    id,
    workspaceId: "ws-1",
    uploadedBy: "alice",
    title: id,
    mimeType,
    sizeBytes: 100,
    sha256: makeSha(id),
    r2Key,
    folderId: null,
  })
}

describe("GenerateThumbnail", () => {
  let repo: FakeDocumentRepository
  let storage: FakeStorageGateway
  let thumbnails: FakeThumbnailGateway
  let useCase: GenerateThumbnail

  beforeEach(() => {
    repo = new FakeDocumentRepository()
    storage = new FakeStorageGateway()
    thumbnails = new FakeThumbnailGateway()
    useCase = new GenerateThumbnail(repo, storage, thumbnails)
  })

  it("stores a WebP under a fixed key and saves the key", async () => {
    await addDocument(repo, storage, "doc-1", "application/pdf")

    const outcome = await useCase.execute({
      documentId: "doc-1",
      workspaceId: "ws-1",
    })

    const key = thumbnailKeyOf("ws-1", "doc-1")
    expect(outcome).toBe("created")
    expect(storage.written.get(key)?.contentType).toBe("image/webp")
    expect((await repo.findById("ws-1", "doc-1"))?.thumbnailKey).toBe(key)
  })

  it("skips a document that already has one, so re-runs do nothing", async () => {
    await addDocument(repo, storage, "doc-1", "application/pdf")
    await useCase.execute({ documentId: "doc-1", workspaceId: "ws-1" })

    const outcome = await useCase.execute({
      documentId: "doc-1",
      workspaceId: "ws-1",
    })

    expect(outcome).toBe("skipped")
    expect(thumbnails.rendered).toHaveLength(1)
    expect(storage.written.size).toBe(1)
  })

  it("leaves unsupported types alone", async () => {
    await addDocument(
      repo,
      storage,
      "doc-1",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    )

    const outcome = await useCase.execute({
      documentId: "doc-1",
      workspaceId: "ws-1",
    })

    expect(outcome).toBe("unsupported")
    expect(storage.written.size).toBe(0)
  })

  it("skips a document from another workspace", async () => {
    await addDocument(repo, storage, "doc-1", "application/pdf")

    const outcome = await useCase.execute({
      documentId: "doc-1",
      workspaceId: "ws-2",
    })

    expect(outcome).toBe("skipped")
  })

  it("throws on a render error without saving a key", async () => {
    await addDocument(repo, storage, "doc-1", "application/pdf")
    thumbnails.failingTypes = ["application/pdf"]

    await expect(
      useCase.execute({ documentId: "doc-1", workspaceId: "ws-1" })
    ).rejects.toThrow("Bad file")
    expect((await repo.findById("ws-1", "doc-1"))?.thumbnailKey).toBeNull()
  })
})

describe("BackfillThumbnails", () => {
  it("makes missing previews and reports failures without looping", async () => {
    const repo = new FakeDocumentRepository()
    const storage = new FakeStorageGateway()
    const thumbnails = new FakeThumbnailGateway()
    const generate = new GenerateThumbnail(repo, storage, thumbnails)
    const useCase = new BackfillThumbnails(repo, thumbnails, generate)

    await addDocument(repo, storage, "pdf-1", "application/pdf")
    await addDocument(repo, storage, "png-1", "image/png")
    await addDocument(repo, storage, "jpeg-1", "image/jpeg")
    thumbnails.failingTypes = ["image/jpeg"]

    const result = await useCase.execute()
    const again = await useCase.execute()

    expect(result.created).toBe(2)
    expect(result.failures.map((f) => f.documentId)).toEqual(["jpeg-1"])
    expect(again.created).toBe(0)
  })
})

describe("GetThumbnail", () => {
  let useCase: GetThumbnail
  let storage: FakeStorageGateway

  beforeEach(async () => {
    const fixture = await makeAclFixture()

    storage = new FakeStorageGateway()
    useCase = new GetThumbnail(fixture.allowedDocuments, fixture.repo, storage)

    for (const id of ["public-doc", "secret-doc"]) {
      const key = thumbnailKeyOf("ws-1", id)

      await storage.putObject(key, new Uint8Array([7]), "image/webp")
      await fixture.repo.setThumbnail("ws-1", id, key)
    }
  })

  it("serves a readable document's thumbnail", async () => {
    const thumbnail = await useCase.execute({
      actor: makeActor("vera"),
      workspaceId: "ws-1",
      documentId: "public-doc",
    })

    expect(await thumbnail.read()).toEqual(new Uint8Array([7]))
    expect(thumbnail.contentType).toBe("image/webp")
  })

  it("returns 404 for a restricted document the reader cannot see", async () => {
    await expect(
      useCase.execute({
        actor: makeActor("bob"),
        workspaceId: "ws-1",
        documentId: "secret-doc",
      })
    ).rejects.toMatchObject({ status: 404 })
  })

  it("returns 404 to members of another workspace", async () => {
    await expect(
      useCase.execute({
        actor: makeActor("mallory"),
        workspaceId: "ws-1",
        documentId: "public-doc",
      })
    ).rejects.toMatchObject({ status: 404 })
  })
})
