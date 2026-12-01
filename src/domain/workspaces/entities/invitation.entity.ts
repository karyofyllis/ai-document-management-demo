import { TInvitableRole } from "@/domain/workspaces/entities/member.entity"

export type TInvitationStatus = "pending" | "accepted" | "rejected" | "canceled"

export interface IInvitation {
  id: string
  workspaceId: string
  workspaceName: string
  email: string
  role: TInvitableRole
  status: TInvitationStatus
  inviterId: string
  expiresAt: Date
  createdAt: Date
}

export const isInvitationOpen = (invitation: IInvitation, now: Date) =>
  invitation.status === "pending" && invitation.expiresAt > now
