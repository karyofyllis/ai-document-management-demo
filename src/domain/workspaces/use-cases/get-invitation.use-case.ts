import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import {
  IInvitation,
  isInvitationOpen,
} from "@/domain/workspaces/entities/invitation.entity"
import { IInvitationRepository } from "@/domain/workspaces/ports/invitation.repository"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IGetInvitationCommand {
  actor: IActor
  invitationId: string
}

@injectable()
export class GetInvitation {
  constructor(
    @inject(TOKENS.InvitationRepository)
    private readonly invitationRepo: IInvitationRepository
  ) {}

  // Only the invited user sees an open invitation; everything else is a 404
  async execute({
    actor,
    invitationId,
  }: IGetInvitationCommand): Promise<IInvitation> {
    const invitation = await this.invitationRepo.findById(invitationId)

    const isForActor =
      invitation?.email.toLowerCase() === actor.email.toLowerCase()

    if (
      !invitation ||
      !isForActor ||
      !isInvitationOpen(invitation, new Date())
    ) {
      throw new AppError("NOT_FOUND", 404, "Invitation not found")
    }

    return invitation
  }
}
