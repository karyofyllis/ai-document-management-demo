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

export type TFileKind = "pdf" | "doc" | "image" | "text" | "other"

export type TDocumentRow = {
  id: string
  title: string
  fileKind: TFileKind
  // Same-origin URL of the worker-made preview; null shows the type icon
  thumbnailUrl: string | null
  typeLabel: string
  sizeBytes: number
  sizeLabel: string
  pagesLabel: string | null
  status: TDocumentStatus
  statusLabel: string
  statusVariant: TStatusBadgeVariant
  // Still with the worker: uploaded, extracting or embedding
  isProcessing: boolean
  errorMessage: string | null
  uploadedAt: number
  uploadedLabel: string
  uploadedShortLabel: string
  // "2 Dec 2026 by Maria P."
  metaLabel: string
  uploadedByLabel: string
  sharingLabel: string
  sharingSourceLabel: string | null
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
  sharingSourceLabel: string | null
  // "Folder", or "Shared items only" when only its contents are shared
  metaLabel: string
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

export type TUploadItemStatus =
  "waiting" | "hashing" | "uploading" | "done" | "error"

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

// The selected row in the browser
export type TSelectedItem = { kind: TShareKind; id: string }

// Row actions, shared by the list, the grid and the details panel
export type TItemActions = {
  // Members and above; viewers stay read-only
  canMove: boolean
  downloadingId: string | null
  // Opens the file viewer; left out inside the viewer itself
  onOpenDocument?: (documentId: string) => void
  onDownload: (documentId: string) => void
  onShare: (target: TShareTarget) => void
  onMove: (item: TMoveItem) => void
  onRename: (folder: TFolderItem) => void
  // Left out where documents cannot be renamed (the viewer)
  onRenameDocument?: (document: TDocumentRow) => void
  onDelete: (folder: TFolderItem) => void
}

export type TBrowserItem =
  | { kind: "folder"; folder: TFolderItem }
  | { kind: "document"; document: TDocumentRow }

// A file or folder in search results, with where it lives
export type TSearchResult = {
  kind: TShareKind
  id: string
  name: string
  href: string
  fileKind: TFileKind | "folder"
  thumbnailUrl: string | null
  // "All files / Contracts"
  locationLabel: string
  // "2 Dec 2026 by Maria P." for files, "Folder" for folders
  metaLabel: string
  uploadedAt: number | null
  sizeBytes: number | null
  sizeLabel: string | null
}
