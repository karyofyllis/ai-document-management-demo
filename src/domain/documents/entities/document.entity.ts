export const DOCUMENT_STATUSES = [
  "uploaded",
  "extracting",
  "embedding",
  "ready",
  "failed",
] as const

export type TDocumentStatus = (typeof DOCUMENT_STATUSES)[number]

// A document that keeps crashing the worker is marked failed instead of requeued forever
export const MAX_PROCESSING_ATTEMPTS = 10

export type TDocumentVisibility = "workspace" | "restricted"

export const ALLOWED_UPLOAD_MIME_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/png",
  "image/jpeg",
  "image/tiff",
  "image/webp",
] as const

export type TUploadMimeType = (typeof ALLOWED_UPLOAD_MIME_TYPES)[number]

export const isAllowedUploadMimeType = (
  value: string
): value is TUploadMimeType =>
  (ALLOWED_UPLOAD_MIME_TYPES as readonly string[]).includes(value)

export interface IDocument {
  id: string
  workspaceId: string
  uploadedBy: string
  title: string
  mimeType: string
  sizeBytes: number
  sha256: string
  r2Key: string
  // null = workspace root
  folderId: string | null
  visibility: TDocumentVisibility
  // true while the ACL is copied from the folder
  inheritsAcl: boolean
  status: TDocumentStatus
  error: string | null
  pageCount: number | null
  // WebP preview made by the worker; null until made or when unsupported
  thumbnailKey: string | null
  createdAt: Date
  updatedAt: Date
}

export const DOCUMENT_TITLE_MAX_LENGTH = 200

export const normalizeDocumentTitle = (title: string) =>
  title
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()

export const isValidDocumentTitle = (title: string) =>
  title.length > 0 && title.length <= DOCUMENT_TITLE_MAX_LENGTH

// Keeps keys readable and safe: no slashes, control chars or long names
export const sanitizeFilename = (name: string) => {
  const cleaned = name
    .normalize("NFC")
    .replace(/[\\/\u0000-\u001f\u007f]/g, "_")
    .replace(/\s+/g, " ")
    .trim()

  return cleaned.slice(-150) || "file"
}

export const buildDocumentKey = (
  workspaceId: string,
  documentId: string,
  filename: string
) => `ws/${workspaceId}/docs/${documentId}/${sanitizeFilename(filename)}`
