import {
  IDocument,
  TDocumentStatus,
} from "@/domain/documents/entities/document.entity"
import {
  TDocumentRow,
  TStatusBadgeVariant,
} from "@/features/documents/data/types"

const STATUS_LABELS: Record<TDocumentStatus, string> = {
  uploaded: "Uploaded",
  extracting: "Extracting",
  embedding: "Embedding",
  ready: "Ready",
  failed: "Failed",
}

const STATUS_VARIANTS: Record<TDocumentStatus, TStatusBadgeVariant> = {
  uploaded: "outline",
  extracting: "secondary",
  embedding: "secondary",
  ready: "default",
  failed: "destructive",
}

const TYPE_LABELS: Record<string, string> = {
  "application/pdf": "PDF",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "Word",
  "image/png": "PNG",
  "image/jpeg": "JPEG",
  "image/tiff": "TIFF",
  "image/webp": "WebP",
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
})

const formatSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export const DocumentPresenter = {
  formatSize,

  toRow: (document: IDocument): TDocumentRow => ({
    id: document.id,
    title: document.title,
    typeLabel: TYPE_LABELS[document.mimeType] ?? "File",
    sizeLabel: formatSize(document.sizeBytes),
    status: document.status,
    statusLabel: STATUS_LABELS[document.status],
    statusVariant: STATUS_VARIANTS[document.status],
    errorMessage: document.status === "failed" ? document.error : null,
    uploadedLabel: dateFormat.format(document.createdAt),
  }),
}
