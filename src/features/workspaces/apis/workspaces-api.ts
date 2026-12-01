import { apiRequest } from "@/lib/api-client"
import { TCreateWorkspaceFormValues } from "@/features/workspaces/schemas/create-workspace.schema"
import { TInviteMemberFormValues } from "@/features/workspaces/schemas/invite-member.schema"

export type TCreateWorkspaceResponse = {
  workspace: { id: string; name: string }
}

export type TInviteMemberResponse = {
  invitation: { id: string; email: string }
  url: string
}

export type TAcceptInvitationResponse = {
  workspaceId: string
}

export type TListMembersResponse = {
  members: { userId: string; name: string; email: string; role: string }[]
}

export const WorkspacesApi = {
  create: (input: TCreateWorkspaceFormValues) =>
    apiRequest<TCreateWorkspaceResponse>("/api/workspaces", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  invite: (workspaceId: string, input: TInviteMemberFormValues) =>
    apiRequest<TInviteMemberResponse>(
      `/api/workspaces/${workspaceId}/invitations`,
      { method: "POST", body: JSON.stringify(input) }
    ),

  members: (workspaceId: string) =>
    apiRequest<TListMembersResponse>(`/api/workspaces/${workspaceId}/members`),

  acceptInvitation: (invitationId: string) =>
    apiRequest<TAcceptInvitationResponse>(
      `/api/invitations/${invitationId}/accept`,
      { method: "POST" }
    ),
}
