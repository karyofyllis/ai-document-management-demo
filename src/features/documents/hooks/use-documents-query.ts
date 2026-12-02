import { useQuery } from "@tanstack/react-query"
import { DocumentsApi } from "@/features/documents/apis/documents-api"
import { TDocumentRow } from "@/features/documents/data/types"

const POLL_INTERVAL_MS = 3000
const IN_PROGRESS_STATUSES = ["uploaded", "extracting", "embedding"]

const hasDocumentsInProgress = (documents?: TDocumentRow[]) =>
  documents?.some((d) => IN_PROGRESS_STATUSES.includes(d.status)) ?? false

// Prefix of every folder's list: invalidating it refreshes them all
export const documentsQueryKey = (workspaceId: string) => [
  "workspaces",
  workspaceId,
  "documents",
]

export const documentsInFolderQueryKey = (
  workspaceId: string,
  folderId: string | null
) => [...documentsQueryKey(workspaceId), "folder", folderId ?? "root"]

export const useDocumentsQuery = (
  workspaceId: string,
  folderId: string | null,
  initialData: TDocumentRow[]
) =>
  useQuery({
    queryKey: documentsInFolderQueryKey(workspaceId, folderId),
    queryFn: async () =>
      (await DocumentsApi.list(workspaceId, folderId)).documents,
    initialData,
    // Poll only while the worker still has something to do
    refetchInterval: (query) =>
      hasDocumentsInProgress(query.state.data) ? POLL_INTERVAL_MS : false,
  })
