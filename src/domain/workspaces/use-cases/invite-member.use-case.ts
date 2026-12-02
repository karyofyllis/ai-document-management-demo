import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import { IInvitation } from "@/domain/workspaces/entities/invitation.entity"
import { TInvitableRole } from "@/domain/workspaces/entities/member.entity"
import { IInvitationRepository } from "@/domain/workspaces/ports/invitation.repository"
import { IWorkspaceRepository } from "@/domain/workspaces/ports/workspace.repository"
import { RequireMember } from "@/domain/workspaces/use-cases/require-member.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export const INVITATION_TTL_MS = 48 * 60 * 60 * 1000

export interface IInviteMemberRequest {
  email: string
  role: TInvitableRole
}

export interface IInviteMemberCommand {
  actor: IActor
  workspaceId: string
  request: IInviteMemberRequest
}

@injectable()
export class InviteMember {
  constructor(
    @inject(RequireMember) private readonly requireMember: RequireMember,
    @inject(TOKENS.WorkspaceRepository)
    private readonly repo: IWorkspaceRepository,
    @inject(TOKENS.InvitationRepository)
    private readonly invitationRepo: IInvitationRepository
  ) {}

  async execute({
    actor,
    workspaceId,
    request,
  }: IInviteMemberCommand): Promise<IInvitation> {
    const inviter = await this.requireMember.execute({
      workspaceId,
      userId: actor.id,
      minRole: "admin",
    })
    const email = request.email.trim().toLowerCase()

    if (request.role === "admin" && inviter.role !== "owner") {
      throw new AppError("FORBIDDEN", 403, "Only the owner can invite admins")
    }

    const existing = await this.repo.findMemberByEmail(workspaceId, email)
    if (existing) throw new AppError("CONFLICT", 409, "Already a member")

    return await this.invitationRepo.create({
      workspaceId,
      email,
      role: request.role,
      inviterId: actor.id,
      expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
    })
  }
}
