import { IDocument } from "@/domain/documents/entities/document.entity"
import {
  IDocumentQueueGateway,
  IProcessDocumentInput,
} from "@/domain/documents/ports/document-queue.gateway"
import {
  ICreateDocumentInput,
  IDocumentRepository,
  IUploadRequestRef,
} from "@/domain/documents/ports/document.repository"
import {
  ICreateUploadUrlInput,
  IStorageGateway,
  IStoredObject,
} from "@/domain/documents/ports/storage.gateway"

export const makeSha = (seed: string) => seed.repeat(64).slice(0, 64)

export class FakeDocumentRepository implements IDocumentRepository {
  documents: IDocument[] = []
  uploadRequests = new Map<string, string>()

  async findById(workspaceId: string, id: string) {
    return (
      this.documents.find(
        (d) => d.workspaceId === workspaceId && d.id === id
      ) ?? null
    )
  }

  async findBySha256(workspaceId: string, sha256: string) {
    return (
      this.documents.find(
        (d) => d.workspaceId === workspaceId && d.sha256 === sha256
      ) ?? null
    )
  }

  async create(input: ICreateDocumentInput) {
    const existing = await this.findBySha256(input.workspaceId, input.sha256)
    if (existing) return existing

    const now = new Date()
    const document: IDocument = {
      ...input,
      visibility: "workspace",
      status: "uploaded",
      error: null,
      pageCount: null,
      createdAt: now,
      updatedAt: now,
    }

    this.documents.push(document)

    return document
  }

  async findUploadRequest(
    userId: string,
    idempotencyKey: string
  ): Promise<IUploadRequestRef | null> {
    const documentId = this.uploadRequests.get(`${userId}:${idempotencyKey}`)
    const document = this.documents.find((d) => d.id === documentId)
    if (!document) return null

    return {
      documentId: document.id,
      workspaceId: document.workspaceId,
    }
  }

  async recordUploadRequest(
    userId: string,
    idempotencyKey: string,
    documentId: string
  ) {
    const key = `${userId}:${idempotencyKey}`
    if (!this.uploadRequests.has(key)) this.uploadRequests.set(key, documentId)
  }

  async list(workspaceId: string) {
    return this.documents.filter((d) => d.workspaceId === workspaceId)
  }
}

export class FakeStorageGateway implements IStorageGateway {
  objects = new Map<string, IStoredObject>()
  uploadUrls: ICreateUploadUrlInput[] = []

  put(key: string, sizeBytes: number) {
    this.objects.set(key, { sizeBytes, contentType: null })
  }

  async createUploadUrl(input: ICreateUploadUrlInput) {
    this.uploadUrls.push(input)

    return {
      url: `https://storage.test/${input.key}?put`,
      headers: { "Content-Type": input.contentType },
      expiresAt: new Date(Date.now() + 300_000),
    }
  }

  async createDownloadUrl(key: string) {
    return `https://storage.test/${key}?get`
  }

  async head(key: string) {
    return this.objects.get(key) ?? null
  }
}

export class FakeDocumentQueue implements IDocumentQueueGateway {
  jobs = new Map<string, IProcessDocumentInput>()

  async enqueueProcessing(input: IProcessDocumentInput) {
    if (!this.jobs.has(input.documentId)) this.jobs.set(input.documentId, input)
  }
}
