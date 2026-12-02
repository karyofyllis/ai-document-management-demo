import { useMutation } from "@tanstack/react-query"
import { DocumentsApi } from "@/features/documents/apis/documents-api"
import { FoldersApi } from "@/features/documents/apis/folders-api"
import { TShareKind } from "@/features/documents/data/types"
import { useInvalidateDocuments } from "@/features/documents/hooks/use-invalidate-documents"

// Back to the parent folder's sharing
export const useResetSharingMutation = (
  workspaceId: string,
  kind: TShareKind,
  id: string
) => {
  const invalidate = useInvalidateDocuments(workspaceId)

  return useMutation({
    mutationFn: () =>
      kind === "document"
        ? DocumentsApi.resetSharing(workspaceId, id)
        : FoldersApi.resetSharing(workspaceId, id),
    onSuccess: invalidate,
  })
}
