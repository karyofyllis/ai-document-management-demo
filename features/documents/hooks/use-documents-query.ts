import { useQuery } from "@tanstack/react-query"
import { DocumentsApi } from "@/features/documents/apis/documents-api"
import { TDocumentRow } from "@/features/documents/data/types"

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
  })
