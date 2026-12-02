import { IChunkWithEmbedding } from "@/domain/documents/entities/chunk.entity"
import {
  IDocumentGrant,
  IReadableDocument,
  IReaderScope,
} from "@/domain/documents/entities/document-access.entity"
import {
  IDocument,
  TDocumentStatus,
  TDocumentVisibility,
} from "@/domain/documents/entities/document.entity"

export interface ICreateDocumentInput {
  id: string
  workspaceId: string
  uploadedBy: string
  title: string
  mimeType: string
  sizeBytes: number
  sha256: string
  r2Key: string
  // Inherits the folder's ACL; null = workspace root
  folderId: string | null
}

export interface IUploadRequestRef {
  documentId: string
  workspaceId: string
}

export type TProcessingStep = "extracting" | "embedding"

export interface IProcessedDocument {
  pageCount: number | null
  chunks: IChunkWithEmbedding[]
}

export interface IDocumentRef {
  id: string
  workspaceId: string
}

export interface IStuckDocumentRef {
  id: string
  workspaceId: string
  status: TDocumentStatus
  r2Key: string
  sizeBytes: number
  // Processing attempts started so far
  attempts: number
  updatedAt: Date
}

export interface IDocumentRepository {
  findById(workspaceId: string, id: string): Promise<IDocument | null>
  findBySha256(workspaceId: string, sha256: string): Promise<IDocument | null>
  // Returns the existing document when (workspace, sha256) already exists
  create(input: ICreateDocumentInput): Promise<IDocument>
  findUploadRequest(
    userId: string,
    idempotencyKey: string
  ): Promise<IUploadRequestRef | null>
  recordUploadRequest(
    userId: string,
    idempotencyKey: string,
    documentId: string
  ): Promise<void>
  // ACL-filtered reads: only documents the reader may see
  listReadable(scope: IReaderScope): Promise<IReadableDocument[]>
  // One folder's readable documents; null = workspace root
  listReadableIn(
    scope: IReaderScope,
    folderId: string | null
  ): Promise<IReadableDocument[]>
  findReadable(
    scope: IReaderScope,
    id: string
  ): Promise<IReadableDocument | null>
  // Readable documents whose title contains the (lowercased) term
  searchReadable(
    scope: IReaderScope,
    term: string,
    limit: number
  ): Promise<IReadableDocument[]>
  setThumbnail(workspaceId: string, id: string, key: string): Promise<void>
  // Any workspace: documents of these types without a thumbnail, oldest first
  listMissingThumbnails(
    mimeTypes: string[],
    limit: number
  ): Promise<IDocumentRef[]>
  // The subset of ids the reader may read
  findReadableIds(scope: IReaderScope, ids: string[]): Promise<string[]>
  findGrants(workspaceId: string, documentId: string): Promise<IDocumentGrant[]>
  // One transaction: set visibility, replace all grants, stop inheriting
  updateSharing(
    workspaceId: string,
    documentId: string,
    visibility: TDocumentVisibility,
    grants: IDocumentGrant[]
  ): Promise<void>
  // Only the title shown in the app; the storage key keeps the upload name
  rename(workspaceId: string, id: string, title: string): Promise<void>
  // Takes the folder's ACL while inheriting; to root it keeps its ACL
  move(workspaceId: string, id: string, folderId: string | null): Promise<void>
  // Inherit the folder's ACL again
  resetSharing(workspaceId: string, id: string): Promise<void>
  // "extracting" also counts a new processing attempt
  startStep(
    workspaceId: string,
    id: string,
    step: TProcessingStep
  ): Promise<void>
  // Never overwrites a document that is already ready
  markFailed(workspaceId: string, id: string, error: string): Promise<void>
  // One transaction: replace all chunks of the document, then mark it ready
  replaceChunksAndMarkReady(
    workspaceId: string,
    id: string,
    processed: IProcessedDocument
  ): Promise<void>
  // System-level scan for the reconciliation job (all workspaces).
  // Processing steps come first, so abandoned uploads cannot fill the limit
  findStuck(updatedBefore: Date): Promise<IStuckDocumentRef[]>
  // Only while still `uploaded`: the bytes never arrived
  deleteAbandonedUpload(workspaceId: string, id: string): Promise<void>
}
