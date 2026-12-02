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
import {
  canManageFolder,
  canReadFolder,
  IFolder,
} from "@/domain/documents/entities/folder.entity"
import {
  ICreateFolderInput,
  IFolderRepository,
} from "@/domain/documents/ports/folder.repository"
import { AppError } from "@/domain/shared/app-error"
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
import { IThumbnailGateway } from "@/domain/documents/ports/thumbnail.gateway"
import {
  IExtractedText,
  ITextExtractorGateway,
} from "@/domain/documents/ports/text-extractor.gateway"
import { ITokenizer } from "@/domain/documents/ports/tokenizer.gateway"

export const makeSha = (seed: string) => seed.repeat(64).slice(0, 64)

export class FakeDocumentRepository implements IDocumentRepository {
  documents: IDocument[] = []
  // Set by FakeFolderRepository so documents can inherit a folder's ACL
  folderRepo: FakeFolderRepository | null = null
  uploadRequests = new Map<string, string>()
  chunks = new Map<string, IChunkWithEmbedding[]>()
  attempts = new Map<string, number>()
  statusHistory: string[] = []
  grants = new Map<string, IDocumentGrant[]>()
  // userId -> display name, like the user table
  userNames = new Map<string, string>()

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
    const folderAcl = input.folderId
      ? this.folderRepo?.aclOf(input.folderId)
      : undefined
    const document: IDocument = {
      ...input,
      visibility: folderAcl?.visibility ?? "workspace",
      inheritsAcl: !!folderAcl,
      status: "uploaded",
      error: null,
      pageCount: null,
      thumbnailKey: null,
      createdAt: now,
      updatedAt: now,
    }

    this.documents.push(document)
    if (folderAcl) this.grants.set(document.id, [...folderAcl.grants])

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
      uploadedByName: this.userNames.get(document.uploadedBy) ?? null,
    }
  }

  async listReadable(scope: IReaderScope) {
    return this.documents
      .map((d) => this.toReadable(scope, d))
      .filter((d) => d !== null)
  }

  async listReadableIn(scope: IReaderScope, folderId: string | null) {
    const readable = await this.listReadable(scope)

    return readable.filter((d) => d.folderId === folderId)
  }

  async findReadable(scope: IReaderScope, id: string) {
    const document = await this.findById(scope.workspaceId, id)
    if (!document) return null

    return this.toReadable(scope, document)
  }

  async searchReadable(scope: IReaderScope, term: string, limit: number) {
    if (!term) return []

    const readable = await this.listReadable(scope)

    return readable
      .filter((d) => d.title.toLocaleLowerCase().includes(term))
      .slice(0, limit)
  }

  async setThumbnail(workspaceId: string, id: string, key: string) {
    this.update(workspaceId, id, { thumbnailKey: key })
  }

  async listMissingThumbnails(mimeTypes: string[], limit: number) {
    return this.documents
      .filter((d) => d.thumbnailKey === null && mimeTypes.includes(d.mimeType))
      .slice(0, limit)
      .map((d) => ({ id: d.id, workspaceId: d.workspaceId }))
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
    document.inheritsAcl = false
    this.grants.set(documentId, grants)
  }

  async rename(workspaceId: string, id: string, title: string) {
    const document = await this.findById(workspaceId, id)
    if (document) document.title = title
  }

  // Same rule as the folder fake: default sharing follows the new folder
  async move(workspaceId: string, id: string, folderId: string | null) {
    const document = await this.findById(workspaceId, id)
    if (!document) return

    const grants = this.grants.get(id) ?? []
    const isDefault = document.visibility === "workspace" && grants.length === 0
    const folderAcl = folderId ? this.folderRepo?.aclOf(folderId) : undefined

    document.folderId = folderId
    document.inheritsAcl = !!folderAcl && (document.inheritsAcl || isDefault)

    if (document.inheritsAcl && folderAcl) {
      document.visibility = folderAcl.visibility
      this.grants.set(id, [...folderAcl.grants])
    }
  }

  async resetSharing(workspaceId: string, id: string) {
    const document = await this.findById(workspaceId, id)
    const folderAcl = document?.folderId
      ? this.folderRepo?.aclOf(document.folderId)
      : undefined
    if (!document || !folderAcl) return

    document.inheritsAcl = true
    document.visibility = folderAcl.visibility
    this.grants.set(id, [...folderAcl.grants])
  }

  async startStep(workspaceId: string, id: string, step: TProcessingStep) {
    if (step === "extracting") {
      this.attempts.set(id, (this.attempts.get(id) ?? 0) + 1)
    }

    this.update(workspaceId, id, { status: step, error: null })
  }

  async markFailed(workspaceId: string, id: string, error: string) {
    const document = await this.findById(workspaceId, id)
    if (document?.status === "ready") return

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
      .sort(
        (a, b) =>
          Number(a.status === "uploaded") - Number(b.status === "uploaded") ||
          a.updatedAt.getTime() - b.updatedAt.getTime()
      )
      .map((d) => ({
        id: d.id,
        workspaceId: d.workspaceId,
        status: d.status,
        r2Key: d.r2Key,
        sizeBytes: d.sizeBytes,
        attempts: this.attempts.get(d.id) ?? 0,
        updatedAt: d.updatedAt,
      }))
  }

  async deleteAbandonedUpload(workspaceId: string, id: string) {
    this.documents = this.documents.filter(
      (d) =>
        !(
          d.workspaceId === workspaceId &&
          d.id === id &&
          d.status === "uploaded"
        )
    )
  }
}

export class FakeStorageGateway implements IStorageGateway {
  objects = new Map<string, IStoredObject>()
  uploadUrls: ICreateUploadUrlInput[] = []
  // Written by putObject, with their bytes
  written = new Map<string, { bytes: Uint8Array; contentType: string }>()
  reads: string[] = []

  put(key: string, sizeBytes: number) {
    this.objects.set(key, { sizeBytes, contentType: null })
  }

  async putObject(key: string, bytes: Uint8Array, contentType: string) {
    this.written.set(key, { bytes, contentType })
  }

  async getObject(key: string) {
    this.reads.push(key)

    const written = this.written.get(key)
    if (written) return written.bytes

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

// In-memory twin of the Drizzle folder repository, including the ACL cascade
export class FakeFolderRepository implements IFolderRepository {
  folders: IFolder[] = []
  grants = new Map<string, IDocumentGrant[]>()

  constructor(private readonly documentRepo: FakeDocumentRepository) {
    documentRepo.folderRepo = this
  }

  aclOf(id: string) {
    const folder = this.folders.find((f) => f.id === id)
    if (!folder) return undefined

    return {
      visibility: folder.visibility,
      grants: this.grants.get(id) ?? [],
    }
  }

  private childrenOf(id: string | null, workspaceId: string) {
    return this.folders.filter(
      (f) => f.workspaceId === workspaceId && f.parentId === id
    )
  }

  private assertUniqueName(
    workspaceId: string,
    parentId: string | null,
    name: string,
    exceptId?: string
  ) {
    const taken = this.childrenOf(parentId, workspaceId).some(
      (f) => f.id !== exceptId && f.name.toLowerCase() === name.toLowerCase()
    )
    if (taken) {
      throw new AppError("CONFLICT", 409, "A folder with this name exists here")
    }
  }

  // Copy the source's ACL to every inheriting folder and document below it
  private propagate(sourceId: string) {
    const source = this.aclOf(sourceId)
    if (!source) return

    const workspaceId = this.folders.find((f) => f.id === sourceId)!.workspaceId
    const reached = [sourceId]
    const queue = [sourceId]

    while (queue.length > 0) {
      const id = queue.shift()!

      this.childrenOf(id, workspaceId)
        .filter((f) => f.inheritsAcl)
        .forEach((f) => {
          f.visibility = source.visibility
          this.grants.set(f.id, [...source.grants])
          reached.push(f.id)
          queue.push(f.id)
        })
    }

    this.documentRepo.documents
      .filter(
        (d) => d.folderId && reached.includes(d.folderId) && d.inheritsAcl
      )
      .forEach((d) => {
        d.visibility = source.visibility
        this.documentRepo.grants.set(d.id, [...source.grants])
      })
  }

  async findById(workspaceId: string, id: string) {
    return (
      this.folders.find((f) => f.workspaceId === workspaceId && f.id === id) ??
      null
    )
  }

  async findGrants(workspaceId: string, folderId: string) {
    const folder = await this.findById(workspaceId, folderId)
    if (!folder) return []

    return this.grants.get(folderId) ?? []
  }

  async listVisible(scope: IReaderScope) {
    const inWorkspace = this.folders.filter(
      (f) => f.workspaceId === scope.workspaceId
    )
    const access = (f: IFolder) => {
      const grants = this.grants.get(f.id) ?? []

      return {
        canRead: canReadFolder(scope, f, grants),
        canManage: canManageFolder(scope, f, grants),
      }
    }

    const readableDocuments = await this.documentRepo.listReadable(scope)
    const seeds = new Set([
      ...inWorkspace.filter((f) => access(f).canRead).map((f) => f.id),
      ...readableDocuments.map((d) => d.folderId).filter((id) => id !== null),
    ])
    const visible = new Set<string>()

    seeds.forEach((id) => {
      let current = inWorkspace.find((f) => f.id === id)

      while (current && !visible.has(current.id)) {
        visible.add(current.id)
        current = inWorkspace.find((f) => f.id === current!.parentId)
      }
    })

    return inWorkspace
      .filter((f) => visible.has(f.id))
      .map((f) => ({ ...f, ...access(f) }))
  }

  async findPath(workspaceId: string, id: string) {
    const path: string[] = []
    let current = await this.findById(workspaceId, id)

    while (current) {
      path.push(current.id)
      current = current.parentId
        ? await this.findById(workspaceId, current.parentId)
        : null
    }

    return path
  }

  async subtreeHeight(workspaceId: string, id: string): Promise<number> {
    const heights = await Promise.all(
      this.childrenOf(id, workspaceId).map((f) =>
        this.subtreeHeight(workspaceId, f.id)
      )
    )

    return heights.length === 0 ? 0 : 1 + Math.max(...heights)
  }

  async create(input: ICreateFolderInput) {
    this.assertUniqueName(input.workspaceId, input.parentId, input.name)

    const parentAcl = input.parentId ? this.aclOf(input.parentId) : undefined
    const now = new Date()
    const folder: IFolder = {
      id: crypto.randomUUID(),
      ...input,
      visibility: parentAcl?.visibility ?? "workspace",
      inheritsAcl: !!parentAcl,
      createdAt: now,
      updatedAt: now,
    }

    this.folders.push(folder)
    if (parentAcl) this.grants.set(folder.id, [...parentAcl.grants])

    return folder
  }

  async rename(workspaceId: string, id: string, name: string) {
    const folder = await this.findById(workspaceId, id)
    if (!folder) return

    this.assertUniqueName(workspaceId, folder.parentId, name, id)
    folder.name = name
  }

  async move(workspaceId: string, id: string, parentId: string | null) {
    const folder = await this.findById(workspaceId, id)
    if (!folder) return

    const targetPath = parentId
      ? await this.findPath(workspaceId, parentId)
      : []
    if (targetPath.includes(id)) {
      throw new AppError("BAD_REQUEST", 400, "A folder cannot move into itself")
    }

    this.assertUniqueName(workspaceId, parentId, folder.name, id)

    const grants = this.grants.get(id) ?? []
    const isDefault = folder.visibility === "workspace" && grants.length === 0
    const parentAcl = parentId ? this.aclOf(parentId) : undefined

    folder.parentId = parentId
    folder.inheritsAcl = !!parentAcl && (folder.inheritsAcl || isDefault)

    if (folder.inheritsAcl && parentAcl) {
      folder.visibility = parentAcl.visibility
      this.grants.set(id, [...parentAcl.grants])
      this.propagate(id)
    }
  }

  async updateSharing(
    workspaceId: string,
    id: string,
    visibility: TDocumentVisibility,
    grants: IDocumentGrant[]
  ) {
    const folder = await this.findById(workspaceId, id)
    if (!folder) return

    folder.visibility = visibility
    folder.inheritsAcl = false
    this.grants.set(id, grants)
    this.propagate(id)
  }

  async resetSharing(workspaceId: string, id: string) {
    const folder = await this.findById(workspaceId, id)
    const parentAcl = folder?.parentId ? this.aclOf(folder.parentId) : undefined
    if (!folder || !parentAcl) return

    folder.inheritsAcl = true
    folder.visibility = parentAcl.visibility
    this.grants.set(id, [...parentAcl.grants])
    this.propagate(id)
  }

  async deleteIfEmpty(workspaceId: string, id: string) {
    const hasChildren = this.childrenOf(id, workspaceId).length > 0
    const hasDocuments = this.documentRepo.documents.some(
      (d) => d.folderId === id
    )
    if (hasChildren || hasDocuments) return false

    this.folders = this.folders.filter((f) => f.id !== id)
    this.grants.delete(id)

    return true
  }
}

export class FakeThumbnailGateway implements IThumbnailGateway {
  mimeTypes = ["application/pdf", "image/png", "image/jpeg"]
  rendered: string[] = []
  // Throws for these document mime types
  failingTypes: string[] = []

  async render(_bytes: Uint8Array, mimeType: string) {
    if (this.failingTypes.includes(mimeType)) throw new Error("Bad file")
    this.rendered.push(mimeType)

    return new Uint8Array([1, 2, 3])
  }
}
