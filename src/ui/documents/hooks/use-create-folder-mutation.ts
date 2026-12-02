import { useMutation } from "@tanstack/react-query"
import { FoldersApi } from "@/ui/documents/apis/folders-api"
import { useInvalidateDocuments } from "@/ui/documents/hooks/use-invalidate-documents"
import { TCreateFolderValues } from "@/ui/documents/schemas/folder.schema"

export const useCreateFolderMutation = (workspaceId: string) => {
  const invalidate = useInvalidateDocuments(workspaceId)

  return useMutation({
    mutationFn: (input: TCreateFolderValues) =>
      FoldersApi.create(workspaceId, input),
    onSuccess: invalidate,
  })
}
