import { apiRequest } from "@/lib/api-client"
import { TDocumentStatus } from "@/domain/documents/entities/document.entity"
import { TDocumentRow } from "@/features/documents/data/types"
import { TRequestUploadValues } from "@/features/documents/schemas/request-upload.schema"

export type TPresignedUpload = {
  url: string
  headers: Record<string, string>
  expiresAt: string
}

export type TRequestUploadResponse = {
  documentId: string
  status: TDocumentStatus
  upload: TPresignedUpload | null
  deduplicated: boolean
}

export type TCompleteUploadResponse = {
  documentId: string
  status: TDocumentStatus
}

export type TListDocumentsResponse = {
  documents: TDocumentRow[]
}

export type TDownloadUrlResponse = {
  url: string
}

export const DocumentsApi = {
  requestUpload: (
    workspaceId: string,
    input: TRequestUploadValues,
    idempotencyKey: string
  ) =>
    apiRequest<TRequestUploadResponse>(
      `/api/workspaces/${workspaceId}/uploads`,
      {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey },
        body: JSON.stringify(input),
      }
    ),

  completeUpload: (workspaceId: string, documentId: string) =>
    apiRequest<TCompleteUploadResponse>(
      `/api/workspaces/${workspaceId}/uploads/${documentId}/complete`,
      { method: "POST" }
    ),

  list: (workspaceId: string) =>
    apiRequest<TListDocumentsResponse>(
      `/api/workspaces/${workspaceId}/documents`
    ),

  downloadUrl: (workspaceId: string, documentId: string) =>
    apiRequest<TDownloadUrlResponse>(
      `/api/workspaces/${workspaceId}/documents/${documentId}/download`
    ),
}
