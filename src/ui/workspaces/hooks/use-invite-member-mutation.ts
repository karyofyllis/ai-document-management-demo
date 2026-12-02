import { useMutation } from "@tanstack/react-query"
import { WorkspacesApi } from "@/ui/workspaces/apis/workspaces-api"
import { TInviteMemberFormValues } from "@/ui/workspaces/schemas/invite-member.schema"

export const useInviteMemberMutation = (workspaceId: string) =>
  useMutation({
    mutationFn: (input: TInviteMemberFormValues) =>
      WorkspacesApi.invite(workspaceId, input),
  })
