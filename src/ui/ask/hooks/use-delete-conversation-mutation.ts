import { useMutation, useQueryClient } from "@tanstack/react-query"
import { ConversationsApi } from "@/ui/ask/apis/conversations-api"
import { conversationsQueryKey } from "@/ui/ask/hooks/use-conversations-query"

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
