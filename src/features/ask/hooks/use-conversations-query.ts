import { useQuery } from "@tanstack/react-query"
import { ConversationsApi } from "@/features/ask/apis/conversations-api"

export const conversationsQueryKey = (workspaceId: string) => [
  "workspaces",
  workspaceId,
  "conversations",
]

export const useConversationsQuery = (workspaceId: string) =>
  useQuery({
    queryKey: conversationsQueryKey(workspaceId),
    queryFn: async () =>
      (await ConversationsApi.list(workspaceId)).conversations,
  })
