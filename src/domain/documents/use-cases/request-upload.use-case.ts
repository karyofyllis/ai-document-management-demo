import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import {
  buildDocumentKey,
  IDocument,
  isAllowedUploadMimeType,
} from "@/domain/documents/entities/document.entity"
import { FolderAccess } from "@/domain/documents/lib/folder-access"
import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import {
  IPresignedUpload,
  IStorageGateway,
} from "@/domain/documents/ports/storage.gateway"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { inject, injectable } from "@/domain/shared/di"
import {
  IRateLimit,
  IRateLimiterGateway,
} from "@/domain/shared/ports/rate-limiter.gateway"
import { rateLimitKey, takeOrThrow } from "@/domain/shared/rate-limit"
import { TOKENS } from "@/domain/shared/tokens"

const SHA256_PATTERN = /^[a-f0-9]{64}$/

export interface IRequestUploadRequest {
  name: string
  sizeBytes: number
  mimeType: string
  sha256: string
  // null = workspace root
  folderId: string | null
}

export interface IRequestUploadResult {
  document: IDocument
  // null when the bytes are already in storage
  upload: IPresignedUpload | null
  deduplicated: boolean
}

export interface IRequestUploadCommand {
  actor: IActor
  workspaceId: string
  request: IRequestUploadRequest
  idempotencyKey: string
}

@injectable()
export class RequestUpload {
  constructor(
    @inject(AllowedDocuments)
    private readonly allowedDocuments: AllowedDocuments,
    @inject(FolderAccess) private readonly folderAccess: FolderAccess,
    @inject(TOKENS.DocumentRepository)
    private readonly repo: IDocumentRepository,
    @inject(TOKENS.StorageGateway) private readonly storage: IStorageGateway,
    @inject(TOKENS.UploadMaxBytes) private readonly maxBytes: number,
    @inject(TOKENS.RateLimiterGateway)
    private readonly rateLimiter: IRateLimiterGateway,
    @inject(TOKENS.UploadRateLimit) private readonly rateLimit: IRateLimit
  ) {}

  async execute({
    actor,
    workspaceId,
    request,
    idempotencyKey,
  }: IRequestUploadCommand): Promise<IRequestUploadResult> {
    const scope = await this.allowedDocuments.execute({
      actor,
      workspaceId,
      minRole: "member",
    })

    await takeOrThrow(this.rateLimiter, {
      key: rateLimitKey("upload", actor.id),
      cost: 1,
      limit: this.rateLimit,
    })

    const sha256 = request.sha256.toLowerCase()

    if (!isAllowedUploadMimeType(request.mimeType)) {
      throw new AppError("BAD_REQUEST", 400, "This file type is not supported")
    }
    if (request.sizeBytes <= 0) {
      throw new AppError("BAD_REQUEST", 400, "The file is empty")
    }
    if (request.sizeBytes > this.maxBytes) {
      throw new AppError("PAYLOAD_TOO_LARGE", 413, "The file is too large")
    }
    if (!SHA256_PATTERN.test(sha256)) {
      throw new AppError("BAD_REQUEST", 400, "Invalid file checksum")
    }

    // Same key again: answer with the same document
    const replay = await this.repo.findUploadRequest(actor.id, idempotencyKey)
    if (replay) {
      if (replay.workspaceId !== workspaceId) {
        throw new AppError("CONFLICT", 409, "Idempotency key already used")
      }

      const document = await this.repo.findReadable(scope, replay.documentId)
      if (!document) throw new AppError("NOT_FOUND", 404, "Document not found")

      return await this.withUploadUrl(actor, document, document.canManage)
    }

    await this.folderAccess.requireAddable(scope, request.folderId)

    const existing = await this.repo.findBySha256(workspaceId, sha256)
    if (existing) {
      // Restricted copy the user may not see: say no more than "it exists"
      const readable = await this.repo.findReadable(scope, existing.id)
      if (!readable) {
        throw new AppError(
          "CONFLICT",
          409,
          "This file already exists in the workspace"
        )
      }

      await this.repo.recordUploadRequest(actor.id, idempotencyKey, existing.id)

      return await this.withUploadUrl(actor, readable, readable.canManage)
    }

    const id = crypto.randomUUID()
    const document = await this.repo.create({
      id,
      workspaceId,
      uploadedBy: actor.id,
      title: request.name.trim(),
      mimeType: request.mimeType,
      sizeBytes: request.sizeBytes,
      sha256,
      r2Key: buildDocumentKey(workspaceId, id, request.name),
      folderId: request.folderId,
    })

    await this.repo.recordUploadRequest(actor.id, idempotencyKey, document.id)

    // A concurrent request with the same file may have won the insert
    if (document.id === id) {
      return {
        document,
        upload: await this.storage.createUploadUrl({
          key: document.r2Key,
          contentType: document.mimeType,
          sizeBytes: document.sizeBytes,
        }),
        deduplicated: false,
      }
    }

    return await this.withUploadUrl(actor, document, false)
  }

  // Deduplicated: the bytes may already be stored
  private async withUploadUrl(
    actor: IActor,
    document: IDocument,
    canManage: boolean
  ): Promise<IRequestUploadResult> {
    const stored = await this.storage.head(document.r2Key)
    if (stored) return { document, upload: null, deduplicated: true }

    // An earlier upload never finished. Only its uploader (or a manager) may
    // write the bytes, or a reader could replace someone else's document
    if (document.uploadedBy !== actor.id && !canManage) {
      throw new AppError(
        "CONFLICT",
        409,
        "This file is still being uploaded by someone else. Try again later"
      )
    }

    const upload = await this.storage.createUploadUrl({
      key: document.r2Key,
      contentType: document.mimeType,
      sizeBytes: document.sizeBytes,
    })

    return {
      document,
      upload,
      deduplicated: true,
    }
  }
}
