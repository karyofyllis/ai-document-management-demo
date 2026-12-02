import { useQuery } from "@tanstack/react-query"
import { DocumentsApi } from "@/ui/documents/apis/documents-api"

// Signed URLs live 60 s: refresh before that so a re-render never loads a dead one
const SIGNED_URL_STALE_MS = 45_000

export const useInlineUrlQuery = (
  workspaceId: string,
  documentId: string,
  enabled: boolean
) =>
  useQuery({
    queryKey: [
      "workspaces",
      workspaceId,
      "documents",
      documentId,
      "inline-url",
    ],
    queryFn: async () =>
      (await DocumentsApi.downloadUrl(workspaceId, documentId, "inline")).url,
    enabled,
    staleTime: SIGNED_URL_STALE_MS,
    // The iframe has already loaded the file; a new URL would reload it
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
