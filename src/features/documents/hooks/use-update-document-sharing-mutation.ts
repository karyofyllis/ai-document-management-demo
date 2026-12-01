import { useMutation, useQueryClient } from "@tanstack/react-query"
import { DocumentsApi } from "@/features/documents/apis/documents-api"
import { documentsQueryKey } from "@/features/documents/hooks/use-documents-query"
import { TShareDocumentValues } from "@/features/documents/schemas/share-document.schema"

export const useUpdateDocumentSharingMutation = (
  workspaceId: string,
  documentId: string
) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: TShareDocumentValues) =>
      DocumentsApi.updateSharing(workspaceId, documentId, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: documentsQueryKey(workspaceId),
      })
    },
  })
}
