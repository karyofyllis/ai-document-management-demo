import { useMutation } from "@tanstack/react-query"
import { AgentActionsApi } from "@/ui/ask/apis/agent-actions-api"
import { TResolveActionValues } from "@/ui/ask/schemas/resolve-action.schema"
import { useInvalidateDocuments } from "@/ui/documents/hooks/use-invalidate-documents"

export const useResolveActionMutation = (workspaceId: string) => {
  const invalidate = useInvalidateDocuments(workspaceId)

  return useMutation({
    mutationFn: ({
      actionId,
      decision,
    }: {
      actionId: string
      decision: TResolveActionValues["decision"]
    }) => AgentActionsApi.resolve(workspaceId, actionId, decision),
    // Folders and files may have changed, even when only some items worked
    onSuccess: ({ action }) => {
      if (action.status !== "rejected") invalidate()
    },
  })
}
