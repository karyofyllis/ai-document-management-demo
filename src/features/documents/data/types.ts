import { TDocumentStatus } from "@/domain/documents/entities/document.entity"

export type TStatusBadgeVariant =
  "default" | "secondary" | "outline" | "destructive"

export type TDocumentRow = {
  id: string
  title: string
  typeLabel: string
  sizeLabel: string
  status: TDocumentStatus
  statusLabel: string
  statusVariant: TStatusBadgeVariant
  errorMessage: string | null
  uploadedLabel: string
}

export type TUploadItemStatus = "hashing" | "uploading" | "done" | "error"

export type TUploadItem = {
  id: string
  name: string
  progress: number
  status: TUploadItemStatus
  error?: string
}
