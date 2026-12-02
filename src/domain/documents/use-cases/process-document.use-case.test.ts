import { beforeEach, describe, expect, it } from "vitest"
import { AppError } from "@/domain/shared/app-error"
import { EmbeddingFailedError } from "@/domain/documents/ports/embedding.gateway"
import {
  FakeDocumentRepository,
  FakeEmbeddingGateway,
  FakeLlmUsageRepository,
  FakeStorageGateway,
  FakeTextExtractor,
  FakeThumbnailGateway,
  FakeTokenizer,
  makeSha,
} from "@/domain/documents/testing/fakes"
import { GenerateThumbnail } from "@/domain/documents/use-cases/generate-thumbnail.use-case"
import {
  NO_TEXT_ERROR,
  ProcessDocument,
  TThumbnailResult,
} from "@/domain/documents/use-cases/process-document.use-case"

const command = {
  documentId: "doc-1",
  workspaceId: "ws-1",
  isFinalAttempt: false,
}

describe("ProcessDocument", () => {
  let repo: FakeDocumentRepository
  let storage: FakeStorageGateway
  let extractor: FakeTextExtractor
  let embeddings: FakeEmbeddingGateway
  let usage: FakeLlmUsageRepository
  let thumbnails: FakeThumbnailGateway
  let useCase: ProcessDocument

  beforeEach(async () => {
    repo = new FakeDocumentRepository()
    storage = new FakeStorageGateway()
    extractor = new FakeTextExtractor()
    embeddings = new FakeEmbeddingGateway()
    usage = new FakeLlmUsageRepository()
    thumbnails = new FakeThumbnailGateway()
    useCase = new ProcessDocument(
      repo,
      storage,
      extractor,
      new FakeTokenizer(),
      embeddings,
      usage,
      new GenerateThumbnail(repo, storage, thumbnails)
    )

    const document = await repo.create({
      id: "doc-1",
      workspaceId: "ws-1",
      uploadedBy: "member",
      title: "Scan.pdf",
      mimeType: "application/pdf",
      sizeBytes: 500,
      sha256: makeSha("a"),
      r2Key: "ws/ws-1/docs/doc-1/Scan.pdf",
      folderId: null,
    })

    storage.put(document.r2Key, 500)
    extractor.result = {
      pages: [
        { page: 1, text: "Το συμβόλαιο λήγει στις 31/12." },
        { page: 2, text: "The rent is 900 euros per month." },
      ],
      pageCount: 2,
    }
  })

  it("extracts, embeds and marks the document ready", async () => {
    const outcome = await useCase.execute(command)
    const document = await repo.findById("ws-1", "doc-1")

    expect(outcome).toBe("ready")
    expect(repo.statusHistory).toEqual(["extracting", "embedding", "ready"])
    expect(document).toMatchObject({
      status: "ready",
      pageCount: 2,
      error: null,
    })
    expect(repo.chunks.get("doc-1")).toHaveLength(1)
    expect(repo.chunks.get("doc-1")?.[0]).toMatchObject({ ordinal: 0, page: 1 })
    expect(usage.rows).toEqual([
      expect.objectContaining({
        workspaceId: "ws-1",
        kind: "embed",
        userId: null,
      }),
    ])
  })

  it("downloads the file once for the thumbnail and the text", async () => {
    const results: TThumbnailResult[] = []

    await useCase.execute({ ...command, onThumbnail: (r) => results.push(r) })

    expect(storage.reads).toEqual(["ws/ws-1/docs/doc-1/Scan.pdf"])
    expect(thumbnails.rendered).toEqual(["application/pdf"])
    expect(results).toEqual([{ outcome: "created" }])
  })

  it("still processes the text when the thumbnail fails", async () => {
    const results: TThumbnailResult[] = []

    thumbnails.failingTypes = ["application/pdf"]

    const outcome = await useCase.execute({
      ...command,
      onThumbnail: (r) => results.push(r),
    })

    expect(outcome).toBe("ready")
    expect(results).toEqual([{ outcome: "failed", error: expect.any(Error) }])
  })

  it("does not duplicate chunks when run again", async () => {
    await useCase.execute(command)

    const [document] = repo.documents
    document.status = "embedding"

    await useCase.execute(command)

    expect(repo.chunks.get("doc-1")).toHaveLength(1)
    expect(repo.attempts.get("doc-1")).toBe(2)
  })

  it("skips a document that is already ready", async () => {
    await useCase.execute(command)

    const outcome = await useCase.execute(command)

    expect(outcome).toBe("skipped")
    expect(embeddings.calls).toBe(1)
  })

  it("skips a document that no longer exists", async () => {
    const outcome = await useCase.execute({ ...command, workspaceId: "ws-2" })

    expect(outcome).toBe("skipped")
    expect(repo.statusHistory).toEqual([])
  })

  it("fails without retrying when there is no text", async () => {
    extractor.result = { pages: [{ page: 1, text: "   " }], pageCount: 1 }

    const outcome = await useCase.execute(command)

    expect(outcome).toBe("failed")
    expect(repo.documents[0]).toMatchObject({
      status: "failed",
      error: NO_TEXT_ERROR,
    })
    expect(embeddings.calls).toBe(0)
  })

  it("rethrows and keeps the status on a non-final attempt", async () => {
    embeddings.error = new Error("socket hang up")

    await expect(useCase.execute(command)).rejects.toThrow("socket hang up")

    expect(repo.documents[0].status).toBe("embedding")
    expect(repo.chunks.has("doc-1")).toBe(false)
  })

  it("records the usage of batches embedded before a failure", async () => {
    embeddings.error = new EmbeddingFailedError(
      {
        model: "fake-embedding",
        inputTokens: 300,
        costUsd: 0.01,
        latencyMs: 9,
      },
      { cause: new Error("socket hang up") }
    )

    await expect(useCase.execute(command)).rejects.toThrow()

    expect(usage.rows).toMatchObject([{ kind: "embed", inputTokens: 300 }])
  })

  it("marks the document failed on the final attempt", async () => {
    extractor.error = new AppError(
      "INTERNAL",
      502,
      "Text extraction failed (HTTP 422)"
    )

    await expect(
      useCase.execute({ ...command, isFinalAttempt: true })
    ).rejects.toThrow()

    expect(repo.documents[0]).toMatchObject({
      status: "failed",
      error: "Text extraction failed (HTTP 422)",
    })
  })

  it("does not store unexpected error messages", async () => {
    embeddings.error = new Error("connect ECONNREFUSED 10.0.0.5:443")

    await expect(
      useCase.execute({ ...command, isFinalAttempt: true })
    ).rejects.toThrow()

    expect(repo.documents[0].error).toBe("Processing failed")
  })
})
