import { useMutation } from "@tanstack/react-query"
import { WorkspacesApi } from "@/ui/workspaces/apis/workspaces-api"

export const useAcceptInvitationMutation = () =>
  useMutation({
    mutationFn: (invitationId: string) =>
      WorkspacesApi.acceptInvitation(invitationId),
  })
