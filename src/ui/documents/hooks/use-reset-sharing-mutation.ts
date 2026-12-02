import { useMutation } from "@tanstack/react-query"
import { DocumentsApi } from "@/ui/documents/apis/documents-api"
import { FoldersApi } from "@/ui/documents/apis/folders-api"
import { TShareKind } from "@/ui/documents/data/types"
import { useInvalidateDocuments } from "@/ui/documents/hooks/use-invalidate-documents"
import { sharingMutationKey } from "@/ui/documents/hooks/use-update-sharing-mutation"

// Back to the parent folder's sharing
export const useResetSharingMutation = (
  workspaceId: string,
  kind: TShareKind,
  id: string
) => {
  const invalidate = useInvalidateDocuments(workspaceId)

  return useMutation({
    mutationKey: sharingMutationKey(workspaceId),
    mutationFn: () =>
      kind === "document"
        ? DocumentsApi.resetSharing(workspaceId, id)
        : FoldersApi.resetSharing(workspaceId, id),
    onSuccess: invalidate,
  })
}
