import { useMutation } from "@tanstack/react-query"
import { FoldersApi } from "@/ui/documents/apis/folders-api"
import { useInvalidateDocuments } from "@/ui/documents/hooks/use-invalidate-documents"

export const useDeleteFolderMutation = (workspaceId: string) => {
  const invalidate = useInvalidateDocuments(workspaceId)

  return useMutation({
    mutationFn: (folderId: string) => FoldersApi.delete(workspaceId, folderId),
    onSuccess: invalidate,
  })
}
