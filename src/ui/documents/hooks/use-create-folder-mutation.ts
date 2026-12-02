import { useMutation } from "@tanstack/react-query"
import { FoldersApi } from "@/ui/documents/apis/folders-api"
import { useInvalidateDocuments } from "@/ui/documents/hooks/use-invalidate-documents"
import { TCreateFolderValues } from "@/ui/documents/schemas/folder.schema"

// Shared with useRenameFolderMutation: the dialog stays open while either runs
export const folderNameMutationKey = (workspaceId: string) => [
  "folder-name",
  workspaceId,
]

export const useCreateFolderMutation = (workspaceId: string) => {
  const invalidate = useInvalidateDocuments(workspaceId)

  return useMutation({
    mutationKey: folderNameMutationKey(workspaceId),
    mutationFn: (input: TCreateFolderValues) =>
      FoldersApi.create(workspaceId, input),
    onSuccess: invalidate,
  })
}
