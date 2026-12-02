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
  inheritsAcl: boolean
  folderId: string | null
  canShare: boolean
}

export type TFolderItem = {
  id: string
  parentId: string | null
  name: string
  href: string
  visibility: TDocumentVisibility
  isRestricted: boolean
  inheritsAcl: boolean
  // false when it is only listed as the path to something shared
  canRead: boolean
  canManage: boolean
  canAdd: boolean
}

export type TBreadcrumbItem = {
  id: string | null
  name: string
  href: string
}

// A row in the move picker: the tree flattened, in order
export type TMoveTarget = {
  id: string | null
  name: string
  depth: number
  disabled: boolean
}

export type TDocumentSharing = {
  documentId: string
  title: string
  uploadedBy: string
  visibility: TDocumentVisibility
  grants: IDocumentGrant[]
  inheritsAcl: boolean
  folderName: string | null
}

export type TFolderSharing = {
  folderId: string
  name: string
  createdBy: string
  visibility: TDocumentVisibility
  grants: IDocumentGrant[]
  inheritsAcl: boolean
  parentName: string | null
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

export type TShareKind = "document" | "folder"

export type TShareTarget = {
  kind: TShareKind
  id: string
  title: string
}

// Document or folder sharing, in one shape for the share dialog
export type TSharing = {
  kind: TShareKind
  id: string
  title: string
  ownerId: string
  visibility: TDocumentVisibility
  grants: IDocumentGrant[]
  inheritsAcl: boolean
  // The folder it inherits from; null at the workspace root
  parentName: string | null
}

// Something to move: a document or a folder
export type TMoveItem = {
  kind: TShareKind
  id: string
  title: string
  parentId: string | null
  inheritsAcl: boolean
}
