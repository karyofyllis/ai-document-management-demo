import { useMutation } from "@tanstack/react-query"
import { DocumentsApi } from "@/features/documents/apis/documents-api"
import { FoldersApi } from "@/features/documents/apis/folders-api"
import { TShareKind } from "@/features/documents/data/types"
import { useInvalidateDocuments } from "@/features/documents/hooks/use-invalidate-documents"
import { TShareDocumentValues } from "@/features/documents/schemas/share-document.schema"

export const useUpdateSharingMutation = (
  workspaceId: string,
  kind: TShareKind,
  id: string
) => {
  const invalidate = useInvalidateDocuments(workspaceId)

  return useMutation({
    mutationFn: (input: TShareDocumentValues) =>
      kind === "document"
        ? DocumentsApi.updateSharing(workspaceId, id, input)
        : FoldersApi.updateSharing(workspaceId, id, input),
    onSuccess: invalidate,
  })
}
