import { IActor } from "@/domain/shared/actor"
import { IInvitationRepository } from "@/domain/workspaces/ports/invitation.repository"
import { GetInvitation } from "@/domain/workspaces/use-cases/get-invitation.use-case"

export interface IAcceptInvitationResult {
  workspaceId: string
}

export class AcceptInvitation {
  constructor(
    private readonly getInvitation: GetInvitation,
    private readonly invitationRepo: IInvitationRepository
  ) {}

  async execute(
    actor: IActor,
    invitationId: string
  ): Promise<IAcceptInvitationResult> {
    const invitation = await this.getInvitation.execute(actor, invitationId)

    await this.invitationRepo.accept(invitation, actor.id)

    return {
      workspaceId: invitation.workspaceId,
    }
  }
}
