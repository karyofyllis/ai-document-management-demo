import {
  IDocumentGrant,
  IReaderScope,
} from "@/domain/documents/entities/document-access.entity"
import { TDocumentVisibility } from "@/domain/documents/entities/document.entity"
import { IFolder } from "@/domain/documents/entities/folder.entity"

export interface ICreateFolderInput {
  workspaceId: string
  parentId: string | null
  name: string
  createdBy: string
}

// canAdd is a domain rule (role), so the repository leaves it out
export type TVisibleFolderRow = IFolder & {
  canRead: boolean
  canManage: boolean
}

// Structure and ACL writes are serialized per workspace and cascade the
// effective ACL to every inheriting folder and document below
export interface IFolderRepository {
  findById(workspaceId: string, id: string): Promise<IFolder | null>
  findGrants(workspaceId: string, folderId: string): Promise<IDocumentGrant[]>
  // Readable folders plus the ancestors of anything readable
  listVisible(scope: IReaderScope): Promise<TVisibleFolderRow[]>
  // [id, parent, ..., root] across all folders, ignoring the ACL
  findPath(workspaceId: string, id: string): Promise<string[]>
  // Levels below the folder: 0 when it has no subfolders
  subtreeHeight(workspaceId: string, id: string): Promise<number>
  // Inherits the parent's ACL. Throws CONFLICT on a duplicate sibling name
  create(input: ICreateFolderInput): Promise<IFolder>
  rename(workspaceId: string, id: string, name: string): Promise<void>
  // Throws BAD_REQUEST when the target is the folder or inside it
  move(workspaceId: string, id: string, parentId: string | null): Promise<void>
  updateSharing(
    workspaceId: string,
    id: string,
    visibility: TDocumentVisibility,
    grants: IDocumentGrant[]
  ): Promise<void>
  resetSharing(workspaceId: string, id: string): Promise<void>
  // false when it still holds folders or documents (readable or not)
  deleteIfEmpty(workspaceId: string, id: string): Promise<boolean>
}
