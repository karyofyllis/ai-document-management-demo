import { useMutation } from "@tanstack/react-query"
import { FoldersApi } from "@/features/documents/apis/folders-api"
import { useInvalidateDocuments } from "@/features/documents/hooks/use-invalidate-documents"
import { TCreateFolderValues } from "@/features/documents/schemas/folder.schema"

export const useCreateFolderMutation = (workspaceId: string) => {
  const invalidate = useInvalidateDocuments(workspaceId)

  return useMutation({
    mutationFn: (input: TCreateFolderValues) =>
      FoldersApi.create(workspaceId, input),
    onSuccess: invalidate,
  })
}
