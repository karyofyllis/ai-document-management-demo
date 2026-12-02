import { apiRequest } from "@/lib/api-client"
import { TFolderItem, TFolderSharing } from "@/features/documents/data/types"
import { TCreateFolderValues } from "@/features/documents/schemas/folder.schema"
import { TShareDocumentValues } from "@/features/documents/schemas/share-document.schema"

export type TListFoldersResponse = {
  folders: TFolderItem[]
}

const folderUrl = (workspaceId: string, folderId: string) =>
  `/api/workspaces/${workspaceId}/folders/${folderId}`

export const FoldersApi = {
  list: (workspaceId: string) =>
    apiRequest<TListFoldersResponse>(`/api/workspaces/${workspaceId}/folders`),

  create: (workspaceId: string, input: TCreateFolderValues) =>
    apiRequest<{ id: string }>(`/api/workspaces/${workspaceId}/folders`, {
      method: "POST",
      body: JSON.stringify(input),
    }),

  rename: (workspaceId: string, folderId: string, name: string) =>
    apiRequest<null>(folderUrl(workspaceId, folderId), {
      method: "PATCH",
      body: JSON.stringify({ name }),
    }),

  move: (workspaceId: string, folderId: string, parentId: string | null) =>
    apiRequest<null>(folderUrl(workspaceId, folderId), {
      method: "PATCH",
      body: JSON.stringify({ parentId }),
    }),

  delete: (workspaceId: string, folderId: string) =>
    apiRequest<null>(folderUrl(workspaceId, folderId), { method: "DELETE" }),

  sharing: (workspaceId: string, folderId: string) =>
    apiRequest<TFolderSharing>(`${folderUrl(workspaceId, folderId)}/sharing`),

  updateSharing: (
    workspaceId: string,
    folderId: string,
    input: TShareDocumentValues
  ) =>
    apiRequest<null>(`${folderUrl(workspaceId, folderId)}/sharing`, {
      method: "PUT",
      body: JSON.stringify(input),
    }),

  resetSharing: (workspaceId: string, folderId: string) =>
    apiRequest<null>(`${folderUrl(workspaceId, folderId)}/sharing`, {
      method: "DELETE",
    }),
}
