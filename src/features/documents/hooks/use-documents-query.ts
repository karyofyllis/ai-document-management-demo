import { useQuery } from "@tanstack/react-query"
import { DocumentsApi } from "@/features/documents/apis/documents-api"
import { TDocumentRow } from "@/features/documents/data/types"

const POLL_INTERVAL_MS = 3000
const IN_PROGRESS_STATUSES = ["uploaded", "extracting", "embedding"]

const hasDocumentsInProgress = (documents?: TDocumentRow[]) =>
  documents?.some((d) => IN_PROGRESS_STATUSES.includes(d.status)) ?? false

export const documentsQueryKey = (workspaceId: string) => [
  "workspaces",
  workspaceId,
  "documents",
]

export const useDocumentsQuery = (
  workspaceId: string,
  initialData: TDocumentRow[]
) =>
  useQuery({
    queryKey: documentsQueryKey(workspaceId),
    queryFn: async () => (await DocumentsApi.list(workspaceId)).documents,
    initialData,
    // Poll only while the worker still has something to do
    refetchInterval: (query) =>
      hasDocumentsInProgress(query.state.data) ? POLL_INTERVAL_MS : false,
  })
