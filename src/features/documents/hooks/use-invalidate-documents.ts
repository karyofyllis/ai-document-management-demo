import { useQueryClient } from "@tanstack/react-query"
import { documentsQueryKey } from "@/features/documents/hooks/use-documents-query"
import { foldersQueryKey } from "@/features/documents/hooks/use-folders-query"

// Folder changes can change access anywhere below, so refresh both lists
export const useInvalidateDocuments = (workspaceId: string) => {
  const queryClient = useQueryClient()

  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: foldersQueryKey(workspaceId) }),
      queryClient.invalidateQueries({
        queryKey: documentsQueryKey(workspaceId),
      }),
    ])
  }
}
