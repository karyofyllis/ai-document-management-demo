import { IDocument } from "@/domain/documents/entities/document.entity"

export interface ICreateDocumentInput {
  id: string
  workspaceId: string
  uploadedBy: string
  title: string
  mimeType: string
  sizeBytes: number
  sha256: string
  r2Key: string
}

export interface IUploadRequestRef {
  documentId: string
  workspaceId: string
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
  list(workspaceId: string): Promise<IDocument[]>
}
