import { beforeEach, describe, expect, it } from "vitest"
import {
  FakeDocumentRepository,
  FakeFolderRepository,
  FakeStorageGateway,
  makeSha,
} from "@/domain/documents/testing/fakes"
import {
  IRequestUploadRequest,
  RequestUpload,
} from "@/domain/documents/use-cases/request-upload.use-case"
import {
  FakeWorkspaceRepository,
  makeActor,
} from "@/domain/workspaces/testing/fakes"
import { FolderAccess } from "@/domain/documents/lib/folder-access"
import { AppError } from "@/domain/shared/app-error"
import { FakeRateLimiter } from "@/domain/shared/testing/fakes"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { RequireMember } from "@/domain/workspaces/use-cases/require-member.use-case"

const MAX_BYTES = 1000

const pdf = (overrides?: Partial<IRequestUploadRequest>) => ({
  name: "Contract.pdf",
  sizeBytes: 500,
  mimeType: "application/pdf",
  sha256: makeSha("a"),
  folderId: null,
  ...overrides,
})

describe("RequestUpload", () => {
  let repo: FakeDocumentRepository
  let storage: FakeStorageGateway
  let rateLimiter: FakeRateLimiter
  let useCase: RequestUpload

  beforeEach(() => {
    const workspaceRepo = new FakeWorkspaceRepository()

    repo = new FakeDocumentRepository()
    storage = new FakeStorageGateway()
    rateLimiter = new FakeRateLimiter()
    useCase = new RequestUpload(
      new AllowedDocuments(new RequireMember(workspaceRepo)),
      new FolderAccess(new FakeFolderRepository(repo)),
      repo,
      storage,
      MAX_BYTES,
      rateLimiter,
      { capacity: 10, refillPerSec: 0.17 }
    )

    workspaceRepo.addMember("ws-1", "member", "member")
    workspaceRepo.addMember("ws-1", "viewer", "viewer")
    workspaceRepo.addMember("ws-1", "other", "member")
    workspaceRepo.addMember("ws-2", "member", "member")
  })

  describe("rate limit", () => {
    it("takes one upload token per request from the user's bucket", async () => {
      await useCase.execute({
        actor: makeActor("member"),
        workspaceId: "ws-1",
        request: pdf(),
        idempotencyKey: "key-1",
      })

      expect(rateLimiter.takes).toEqual([
        {
          key: "rate:upload:member",
          cost: 1,
          limit: { capacity: 10, refillPerSec: 0.17 },
        },
      ])
    })

    it("returns 429 with Retry-After and creates nothing", async () => {
      rateLimiter.retryAfterSeconds = 4.5

      const result = useCase.execute({
        actor: makeActor("member"),
        workspaceId: "ws-1",
        request: pdf(),
        idempotencyKey: "key-1",
      })

      await expect(result).rejects.toMatchObject({
        code: "RATE_LIMITED",
        status: 429,
        retryAfterSeconds: 4.5,
      })
      await expect(result).rejects.toBeInstanceOf(AppError)
      expect(storage.uploadUrls).toHaveLength(0)
    })

    it("answers 404 to a non-member before touching the limit", async () => {
      const result = useCase.execute({
        actor: makeActor("member"),
        workspaceId: "ws-3",
        request: pdf(),
        idempotencyKey: "key-1",
      })

      await expect(result).rejects.toMatchObject({ status: 404 })
      expect(rateLimiter.takes).toHaveLength(0)
    })
  })

  it("creates a document and returns an upload URL", async () => {
    const result = await useCase.execute({
      actor: makeActor("member"),
      workspaceId: "ws-1",
      request: pdf(),
      idempotencyKey: "key-1",
    })

    expect(result.deduplicated).toBe(false)
    expect(result.upload?.url).toContain(result.document.r2Key)
    expect(result.document.status).toBe("uploaded")
    expect(result.document.r2Key).toBe(
      `ws/ws-1/docs/${result.document.id}/Contract.pdf`
    )
  })

  it("forbids a viewer from uploading", async () => {
    await expect(
      useCase.execute({
        actor: makeActor("viewer"),
        workspaceId: "ws-1",
        request: pdf(),
        idempotencyKey: "key-1",
      })
    ).rejects.toMatchObject({ status: 403 })

    expect(repo.documents).toHaveLength(0)
  })

  it("returns 404 for a non-member", async () => {
    await expect(
      useCase.execute({
        actor: makeActor("stranger"),
        workspaceId: "ws-1",
        request: pdf(),
        idempotencyKey: "key-1",
      })
    ).rejects.toMatchObject({ status: 404 })
  })

  it("rejects an unsupported file type", async () => {
    await expect(
      useCase.execute({
        actor: makeActor("member"),
        workspaceId: "ws-1",
        request: pdf({ mimeType: "application/x-msdownload" }),
        idempotencyKey: "key-1",
      })
    ).rejects.toMatchObject({ status: 400 })
  })

  it("rejects a file over the size limit", async () => {
    await expect(
      useCase.execute({
        actor: makeActor("member"),
        workspaceId: "ws-1",
        request: pdf({ sizeBytes: MAX_BYTES + 1 }),
        idempotencyKey: "key-1",
      })
    ).rejects.toMatchObject({ status: 413 })
  })

  it("replays the same idempotency key to the same document", async () => {
    const first = await useCase.execute({
      actor: makeActor("member"),
      workspaceId: "ws-1",
      request: pdf(),
      idempotencyKey: "key-1",
    })
    const second = await useCase.execute({
      actor: makeActor("member"),
      workspaceId: "ws-1",
      request: pdf(),
      idempotencyKey: "key-1",
    })

    expect(second.document.id).toBe(first.document.id)
    expect(repo.documents).toHaveLength(1)
  })

  it("rejects an idempotency key reused in another workspace", async () => {
    await useCase.execute({
      actor: makeActor("member"),
      workspaceId: "ws-1",
      request: pdf(),
      idempotencyKey: "key-1",
    })

    await expect(
      useCase.execute({
        actor: makeActor("member"),
        workspaceId: "ws-2",
        request: pdf(),
        idempotencyKey: "key-1",
      })
    ).rejects.toMatchObject({ status: 409 })
  })

  it("returns the existing document for the same file", async () => {
    const first = await useCase.execute({
      actor: makeActor("member"),
      workspaceId: "ws-1",
      request: pdf(),
      idempotencyKey: "key-1",
    })

    storage.put(first.document.r2Key, 500)

    const second = await useCase.execute({
      actor: makeActor("member"),
      workspaceId: "ws-1",
      request: pdf({ name: "Copy.pdf" }),
      idempotencyKey: "key-2",
    })

    expect(second.document.id).toBe(first.document.id)
    expect(second.deduplicated).toBe(true)
    expect(second.upload).toBeNull()
  })

  it("does not reveal a restricted copy the user cannot read", async () => {
    const first = await useCase.execute({
      actor: makeActor("member"),
      workspaceId: "ws-1",
      request: pdf(),
      idempotencyKey: "key-1",
    })

    await repo.updateSharing("ws-1", first.document.id, "restricted", [])

    const attempt = useCase.execute({
      actor: makeActor("other"),
      workspaceId: "ws-1",
      request: pdf(),
      idempotencyKey: "key-2",
    })

    await expect(attempt).rejects.toMatchObject({ status: 409 })
    await expect(attempt).rejects.not.toHaveProperty("documentId")
    expect(await repo.findUploadRequest("other", "key-2")).toBeNull()
  })

  it("hands out a new URL when the earlier upload never arrived", async () => {
    const first = await useCase.execute({
      actor: makeActor("member"),
      workspaceId: "ws-1",
      request: pdf(),
      idempotencyKey: "key-1",
    })
    const second = await useCase.execute({
      actor: makeActor("member"),
      workspaceId: "ws-1",
      request: pdf(),
      idempotencyKey: "key-2",
    })

    expect(second.document.id).toBe(first.document.id)
    expect(second.upload).not.toBeNull()
  })

  it("does not let another reader write a stalled upload", async () => {
    const first = await useCase.execute({
      actor: makeActor("member"),
      workspaceId: "ws-1",
      request: pdf(),
      idempotencyKey: "key-1",
    })

    const attempt = useCase.execute({
      actor: makeActor("other"),
      workspaceId: "ws-1",
      request: pdf(),
      idempotencyKey: "key-2",
    })

    await expect(attempt).rejects.toMatchObject({ status: 409 })
    expect(storage.uploadUrls).toHaveLength(1)
    expect(storage.uploadUrls[0].key).toBe(first.document.r2Key)
  })

  it("keeps the same file separate per workspace", async () => {
    const first = await useCase.execute({
      actor: makeActor("member"),
      workspaceId: "ws-1",
      request: pdf(),
      idempotencyKey: "key-1",
    })
    const second = await useCase.execute({
      actor: makeActor("member"),
      workspaceId: "ws-2",
      request: pdf(),
      idempotencyKey: "key-2",
    })

    expect(second.document.id).not.toBe(first.document.id)
  })
})
