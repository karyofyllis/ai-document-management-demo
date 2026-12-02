import { useMutation } from "@tanstack/react-query"
import { FoldersApi } from "@/ui/documents/apis/folders-api"
import { useInvalidateDocuments } from "@/ui/documents/hooks/use-invalidate-documents"

export const useRenameFolderMutation = (workspaceId: string) => {
  const invalidate = useInvalidateDocuments(workspaceId)

  return useMutation({
    mutationFn: ({ folderId, name }: { folderId: string; name: string }) =>
      FoldersApi.rename(workspaceId, folderId, name),
    onSuccess: invalidate,
  })
}
