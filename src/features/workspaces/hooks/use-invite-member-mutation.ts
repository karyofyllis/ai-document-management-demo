import { useMutation } from "@tanstack/react-query"
import { WorkspacesApi } from "@/features/workspaces/apis/workspaces-api"
import { TInviteMemberFormValues } from "@/features/workspaces/schemas/invite-member.schema"

export const useInviteMemberMutation = (workspaceId: string) =>
  useMutation({
    mutationFn: (input: TInviteMemberFormValues) =>
      WorkspacesApi.invite(workspaceId, input),
  })
