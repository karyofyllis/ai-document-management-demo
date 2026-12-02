import { useMutation } from "@tanstack/react-query"
import { DocumentsApi } from "@/ui/documents/apis/documents-api"
import { FoldersApi } from "@/ui/documents/apis/folders-api"
import { TShareKind } from "@/ui/documents/data/types"
import { useInvalidateDocuments } from "@/ui/documents/hooks/use-invalidate-documents"
import { TShareDocumentValues } from "@/ui/documents/schemas/share-document.schema"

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
