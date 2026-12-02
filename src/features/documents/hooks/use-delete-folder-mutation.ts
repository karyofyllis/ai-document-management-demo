import { useMutation } from "@tanstack/react-query"
import { FoldersApi } from "@/features/documents/apis/folders-api"
import { useInvalidateDocuments } from "@/features/documents/hooks/use-invalidate-documents"

export const useDeleteFolderMutation = (workspaceId: string) => {
  const invalidate = useInvalidateDocuments(workspaceId)

  return useMutation({
    mutationFn: (folderId: string) => FoldersApi.delete(workspaceId, folderId),
    onSuccess: invalidate,
  })
}
