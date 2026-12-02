import { useMutation } from "@tanstack/react-query"
import { DocumentsApi } from "@/features/documents/apis/documents-api"
import { FoldersApi } from "@/features/documents/apis/folders-api"
import { TMoveItem } from "@/features/documents/data/types"
import { useInvalidateDocuments } from "@/features/documents/hooks/use-invalidate-documents"

export type TMoveItemInput = {
  item: TMoveItem
  // null = workspace root
  targetId: string | null
}

export const useMoveItemMutation = (workspaceId: string) => {
  const invalidate = useInvalidateDocuments(workspaceId)

  return useMutation({
    mutationFn: ({ item, targetId }: TMoveItemInput) =>
      item.kind === "document"
        ? DocumentsApi.move(workspaceId, item.id, targetId)
        : FoldersApi.move(workspaceId, item.id, targetId),
    onSuccess: invalidate,
  })
}
