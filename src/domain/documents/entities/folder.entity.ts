import {
  canManageAcl,
  canReadAcl,
  IAclSubject,
  IDocumentGrant,
  IReaderScope,
} from "@/domain/documents/entities/document-access.entity"
import { TDocumentVisibility } from "@/domain/documents/entities/document.entity"
import { hasMinRole } from "@/domain/workspaces/entities/member.entity"

export const FOLDER_NAME_MAX_LENGTH = 100
export const FOLDER_MAX_DEPTH = 10

export interface IFolder {
  id: string
  workspaceId: string
  // null = workspace root
  parentId: string | null
  name: string
  createdBy: string
  visibility: TDocumentVisibility
  // true while the ACL is copied from the parent folder
  inheritsAcl: boolean
  createdAt: Date
  updatedAt: Date
}

// A folder in the tree the reader sees: readable, or on the path to something readable
export interface IVisibleFolder extends IFolder {
  canRead: boolean
  canManage: boolean
  canAdd: boolean
}

const folderAcl = (folder: IFolder): IAclSubject => ({
  workspaceId: folder.workspaceId,
  visibility: folder.visibility,
  ownerId: folder.createdBy,
})

export const canReadFolder = (
  scope: IReaderScope,
  folder: IFolder,
  grants: IDocumentGrant[]
) => canReadAcl(scope, folderAcl(folder), grants)

export const canManageFolder = (
  scope: IReaderScope,
  folder: IFolder,
  grants: IDocumentGrant[]
) => canManageAcl(scope, folderAcl(folder), grants)

// Upload, create a subfolder or move something in. null = workspace root
export const canAddTo = (
  scope: IReaderScope,
  folder: Pick<IVisibleFolder, "canRead" | "canManage" | "visibility"> | null
) => {
  if (!hasMinRole(scope.role, "member")) return false
  if (!folder) return true

  return (
    folder.canRead && (folder.visibility === "workspace" || folder.canManage)
  )
}

export const normalizeFolderName = (name: string) =>
  name
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()

export const isValidFolderName = (name: string) =>
  name.length > 0 && name.length <= FOLDER_NAME_MAX_LENGTH
