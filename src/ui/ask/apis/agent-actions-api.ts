import { apiRequest } from "@/shared/lib/api-client"
import { TAgentActionView } from "@/ui/ask/data/types"
import { TResolveActionValues } from "@/ui/ask/schemas/resolve-action.schema"

export type TResolveActionResponse = {
  action: TAgentActionView
}

export const AgentActionsApi = {
  resolve: (
    workspaceId: string,
    actionId: string,
    decision: TResolveActionValues["decision"]
  ) =>
    apiRequest<TResolveActionResponse>(
      `/api/workspaces/${workspaceId}/agent-actions/${actionId}`,
      { method: "POST", body: JSON.stringify({ decision }) }
    ),
}
