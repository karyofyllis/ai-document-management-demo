import { apiRequest } from "@/lib/api-client"
import { TConversationItem } from "@/features/ask/data/types"

export type TListConversationsResponse = {
  conversations: TConversationItem[]
}

export const ConversationsApi = {
  list: (workspaceId: string) =>
    apiRequest<TListConversationsResponse>(
      `/api/workspaces/${workspaceId}/conversations`
    ),

  delete: (workspaceId: string, conversationId: string) =>
    apiRequest<null>(
      `/api/workspaces/${workspaceId}/conversations/${conversationId}`,
      { method: "DELETE" }
    ),
}
