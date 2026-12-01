import { useQuery } from "@tanstack/react-query"
import { WorkspacesApi } from "@/features/workspaces/apis/workspaces-api"

export const membersQueryKey = (workspaceId: string) => [
  "workspaces",
  workspaceId,
  "members",
]

export const useMembersQuery = (workspaceId: string, enabled = true) =>
  useQuery({
    queryKey: membersQueryKey(workspaceId),
    queryFn: async () => (await WorkspacesApi.members(workspaceId)).members,
    enabled,
  })
