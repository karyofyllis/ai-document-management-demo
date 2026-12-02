import { useMutation } from "@tanstack/react-query"
import { DocumentsApi } from "@/ui/documents/apis/documents-api"
import { useInvalidateDocuments } from "@/ui/documents/hooks/use-invalidate-documents"

export const useRenameDocumentMutation = (workspaceId: string) => {
  const invalidate = useInvalidateDocuments(workspaceId)

  return useMutation({
    mutationFn: ({
      documentId,
      title,
    }: {
      documentId: string
      title: string
    }) => DocumentsApi.rename(workspaceId, documentId, title),
    onSuccess: invalidate,
  })
}
