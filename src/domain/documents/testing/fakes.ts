import { IChunkWithEmbedding } from "@/domain/documents/entities/chunk.entity"
import {
  canManageDocument,
  canReadDocument,
  IDocumentGrant,
  IReaderScope,
} from "@/domain/documents/entities/document-access.entity"
import {
  IDocument,
  TDocumentVisibility,
} from "@/domain/documents/entities/document.entity"
import {
  IDocumentQueueGateway,
  IProcessDocumentInput,
} from "@/domain/documents/ports/document-queue.gateway"
import {
  ICreateDocumentInput,
  IDocumentRepository,
  IProcessedDocument,
  IUploadRequestRef,
  TProcessingStep,
} from "@/domain/documents/ports/document.repository"
import { IEmbeddingGateway } from "@/domain/documents/ports/embedding.gateway"
import {
  ILlmUsageRepository,
  IRecordLlmUsageInput,
} from "@/domain/documents/ports/llm-usage.repository"
import {
  ICreateUploadUrlInput,
  IStorageGateway,
  IStoredObject,
} from "@/domain/documents/ports/storage.gateway"
import {
  IExtractedText,
  ITextExtractorGateway,
} from "@/domain/documents/ports/text-extractor.gateway"
import { ITokenizer } from "@/domain/documents/ports/tokenizer.gateway"

export const makeSha = (seed: string) => seed.repeat(64).slice(0, 64)

export class FakeDocumentRepository implements IDocumentRepository {
  documents: IDocument[] = []
  uploadRequests = new Map<string, string>()
  chunks = new Map<string, IChunkWithEmbedding[]>()
  attempts = new Map<string, number>()
  statusHistory: string[] = []
  grants = new Map<string, IDocumentGrant[]>()

  private update(workspaceId: string, id: string, patch: Partial<IDocument>) {
    const document = this.documents.find(
      (d) => d.workspaceId === workspaceId && d.id === id
    )
    if (!document) return

    Object.assign(document, patch, { updatedAt: new Date() })
    if (patch.status) this.statusHistory.push(patch.status)
  }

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

  // Same rules as the SQL in the Drizzle repository
  private toReadable(scope: IReaderScope, document: IDocument) {
    const grants = this.grants.get(document.id) ?? []
    if (!canReadDocument(scope, document, grants)) return null

    return {
      ...document,
      canManage: canManageDocument(scope, document, grants),
    }
  }

  async listReadable(scope: IReaderScope) {
    return this.documents
      .map((d) => this.toReadable(scope, d))
      .filter((d) => d !== null)
  }

  async findReadable(scope: IReaderScope, id: string) {
    const document = await this.findById(scope.workspaceId, id)
    if (!document) return null

    return this.toReadable(scope, document)
  }

  async findReadableIds(scope: IReaderScope, ids: string[]) {
    const readable = await this.listReadable(scope)

    return readable.filter((d) => ids.includes(d.id)).map((d) => d.id)
  }

  async findGrants(workspaceId: string, documentId: string) {
    const document = await this.findById(workspaceId, documentId)
    if (!document) return []

    return this.grants.get(documentId) ?? []
  }

  async updateSharing(
    workspaceId: string,
    documentId: string,
    visibility: TDocumentVisibility,
    grants: IDocumentGrant[]
  ) {
    const document = await this.findById(workspaceId, documentId)
    if (!document) return

    document.visibility = visibility
    this.grants.set(documentId, grants)
  }

  async startStep(workspaceId: string, id: string, step: TProcessingStep) {
    if (step === "extracting") {
      this.attempts.set(id, (this.attempts.get(id) ?? 0) + 1)
    }

    this.update(workspaceId, id, { status: step, error: null })
  }

  async markFailed(workspaceId: string, id: string, error: string) {
    this.update(workspaceId, id, { status: "failed", error })
  }

  async replaceChunksAndMarkReady(
    workspaceId: string,
    id: string,
    processed: IProcessedDocument
  ) {
    this.chunks.set(id, processed.chunks)
    this.update(workspaceId, id, {
      status: "ready",
      error: null,
      pageCount: processed.pageCount,
    })
  }

  async findStuck(updatedBefore: Date) {
    return this.documents
      .filter(
        (d) =>
          ["uploaded", "extracting", "embedding"].includes(d.status) &&
          d.updatedAt < updatedBefore
      )
      .map((d) => ({ id: d.id, workspaceId: d.workspaceId, status: d.status }))
  }
}

export class FakeStorageGateway implements IStorageGateway {
  objects = new Map<string, IStoredObject>()
  uploadUrls: ICreateUploadUrlInput[] = []

  put(key: string, sizeBytes: number) {
    this.objects.set(key, { sizeBytes, contentType: null })
  }

  async getObject(key: string) {
    const object = this.objects.get(key)
    if (!object) throw new Error(`Missing object ${key}`)

    return new Uint8Array(object.sizeBytes)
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
  requeued: IProcessDocumentInput[] = []

  async enqueueProcessing(input: IProcessDocumentInput) {
    if (!this.jobs.has(input.documentId)) this.jobs.set(input.documentId, input)
  }

  async requeueProcessing(input: IProcessDocumentInput) {
    this.jobs.set(input.documentId, input)
    this.requeued.push(input)
  }
}

// One token per word keeps the chunking maths easy to follow in tests
export class FakeTokenizer implements ITokenizer {
  count(text: string) {
    return text.split(/\s+/).filter(Boolean).length
  }
}

export class FakeTextExtractor implements ITextExtractorGateway {
  result: IExtractedText = { pages: [], pageCount: null }
  error: Error | null = null

  async extract() {
    if (this.error) throw this.error

    return this.result
  }
}

export class FakeEmbeddingGateway implements IEmbeddingGateway {
  calls = 0
  error: Error | null = null

  async embed(texts: string[]) {
    this.calls++
    if (this.error) throw this.error

    return {
      embeddings: texts.map((_, index) => [index, 0, 0]),
      model: "fake-embedding",
      inputTokens: texts.length * 10,
      costUsd: 0.0001,
      latencyMs: 5,
    }
  }
}

export class FakeLlmUsageRepository implements ILlmUsageRepository {
  rows: IRecordLlmUsageInput[] = []

  async record(input: IRecordLlmUsageInput) {
    this.rows.push(input)
  }
}
