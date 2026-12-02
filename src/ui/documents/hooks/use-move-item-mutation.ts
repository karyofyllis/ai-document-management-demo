import { useMutation } from "@tanstack/react-query"
import { DocumentsApi } from "@/ui/documents/apis/documents-api"
import { FoldersApi } from "@/ui/documents/apis/folders-api"
import { TMoveItem } from "@/ui/documents/data/types"
import { useInvalidateDocuments } from "@/ui/documents/hooks/use-invalidate-documents"

export type TMoveItemInput = {
  item: TMoveItem
  // null = workspace root
  targetId: string | null
}

// Lets the dialog know a move is running, to keep it open until it settles
export const moveItemMutationKey = (workspaceId: string) => [
  "move-item",
  workspaceId,
]

export const useMoveItemMutation = (workspaceId: string) => {
  const invalidate = useInvalidateDocuments(workspaceId)

  return useMutation({
    mutationKey: moveItemMutationKey(workspaceId),
    mutationFn: ({ item, targetId }: TMoveItemInput) =>
      item.kind === "document"
        ? DocumentsApi.move(workspaceId, item.id, targetId)
        : FoldersApi.move(workspaceId, item.id, targetId),
    onSuccess: invalidate,
  })
}
