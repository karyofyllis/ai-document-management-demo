import { apiRequest } from "@/lib/api-client"
import { TDocumentStatus } from "@/domain/documents/entities/document.entity"
import { TDocumentRow, TDocumentSharing } from "@/features/documents/data/types"
import { TRequestUploadValues } from "@/features/documents/schemas/request-upload.schema"
import { TShareDocumentValues } from "@/features/documents/schemas/share-document.schema"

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

  list: (workspaceId: string, folderId: string | null) =>
    apiRequest<TListDocumentsResponse>(
      folderId
        ? `/api/workspaces/${workspaceId}/documents?folderId=${folderId}`
        : `/api/workspaces/${workspaceId}/documents`
    ),

  move: (workspaceId: string, documentId: string, folderId: string | null) =>
    apiRequest<null>(
      `/api/workspaces/${workspaceId}/documents/${documentId}/move`,
      { method: "POST", body: JSON.stringify({ folderId }) }
    ),

  resetSharing: (workspaceId: string, documentId: string) =>
    apiRequest<null>(
      `/api/workspaces/${workspaceId}/documents/${documentId}/sharing`,
      { method: "DELETE" }
    ),

  downloadUrl: (
    workspaceId: string,
    documentId: string,
    disposition: "attachment" | "inline" = "attachment"
  ) =>
    apiRequest<TDownloadUrlResponse>(
      `/api/workspaces/${workspaceId}/documents/${documentId}/download?disposition=${disposition}`
    ),

  sharing: (workspaceId: string, documentId: string) =>
    apiRequest<TDocumentSharing>(
      `/api/workspaces/${workspaceId}/documents/${documentId}/sharing`
    ),

  updateSharing: (
    workspaceId: string,
    documentId: string,
    input: TShareDocumentValues
  ) =>
    apiRequest<null>(
      `/api/workspaces/${workspaceId}/documents/${documentId}/sharing`,
      { method: "PUT", body: JSON.stringify(input) }
    ),
}
