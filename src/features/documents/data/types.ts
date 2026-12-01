import {
  IDocumentGrant,
  TGrantAccess,
} from "@/domain/documents/entities/document-access.entity"
import {
  TDocumentStatus,
  TDocumentVisibility,
} from "@/domain/documents/entities/document.entity"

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
  visibility: TDocumentVisibility
  isRestricted: boolean
  canShare: boolean
}

export type TDocumentSharing = {
  documentId: string
  title: string
  uploadedBy: string
  visibility: TDocumentVisibility
  grants: IDocumentGrant[]
}

export type TShareMember = {
  userId: string
  name: string
  email: string
  role: string
}

export type TShareOption = {
  value: string
  label: string
}

export type TGrantRow = {
  label: string
  description: string
  access: TGrantAccess
}

export type TUploadItemStatus = "hashing" | "uploading" | "done" | "error"

export type TUploadItem = {
  id: string
  name: string
  progress: number
  status: TUploadItemStatus
  error?: string
}
