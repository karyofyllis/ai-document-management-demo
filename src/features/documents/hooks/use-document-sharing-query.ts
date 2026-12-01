import { useQuery } from "@tanstack/react-query"
import { DocumentsApi } from "@/features/documents/apis/documents-api"

export const documentSharingQueryKey = (
  workspaceId: string,
  documentId: string
) => ["workspaces", workspaceId, "documents", documentId, "sharing"]

export const useDocumentSharingQuery = (
  workspaceId: string,
  documentId: string | null
) =>
  useQuery({
    queryKey: documentSharingQueryKey(workspaceId, documentId ?? ""),
    queryFn: () => DocumentsApi.sharing(workspaceId, documentId ?? ""),
    enabled: documentId !== null,
    // Always load fresh grants when the dialog opens
    staleTime: 0,
    gcTime: 0,
  })
