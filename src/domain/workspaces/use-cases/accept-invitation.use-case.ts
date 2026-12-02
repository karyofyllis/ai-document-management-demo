import { IActor } from "@/domain/shared/actor"
import { IInvitationRepository } from "@/domain/workspaces/ports/invitation.repository"
import { GetInvitation } from "@/domain/workspaces/use-cases/get-invitation.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IAcceptInvitationResult {
  workspaceId: string
}

export interface IAcceptInvitationCommand {
  actor: IActor
  invitationId: string
}

@injectable()
export class AcceptInvitation {
  constructor(
    @inject(GetInvitation) private readonly getInvitation: GetInvitation,
    @inject(TOKENS.InvitationRepository)
    private readonly invitationRepo: IInvitationRepository
  ) {}

  async execute({
    actor,
    invitationId,
  }: IAcceptInvitationCommand): Promise<IAcceptInvitationResult> {
    const invitation = await this.getInvitation.execute({ actor, invitationId })

    await this.invitationRepo.accept(invitation, actor.id)

    return {
      workspaceId: invitation.workspaceId,
    }
  }
}
