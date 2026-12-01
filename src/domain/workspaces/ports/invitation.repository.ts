import { IInvitation } from "@/domain/workspaces/entities/invitation.entity"
import { TInvitableRole } from "@/domain/workspaces/entities/member.entity"

export interface ICreateInvitationInput {
  workspaceId: string
  email: string
  role: TInvitableRole
  inviterId: string
  expiresAt: Date
}

export interface IInvitationRepository {
  create(input: ICreateInvitationInput): Promise<IInvitation>
  findById(id: string): Promise<IInvitation | null>
  // Adds the member and marks the invitation accepted in one transaction
  accept(invitation: IInvitation, userId: string): Promise<void>
}
