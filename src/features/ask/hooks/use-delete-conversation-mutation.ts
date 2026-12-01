import { useMutation, useQueryClient } from "@tanstack/react-query"
import { ConversationsApi } from "@/features/ask/apis/conversations-api"
import { conversationsQueryKey } from "@/features/ask/hooks/use-conversations-query"

export const useDeleteConversationMutation = (workspaceId: string) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (conversationId: string) =>
      ConversationsApi.delete(workspaceId, conversationId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: conversationsQueryKey(workspaceId),
      })
    },
  })
}
