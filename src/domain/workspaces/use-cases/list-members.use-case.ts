import { IActor } from "@/domain/shared/actor"
import { IMember } from "@/domain/workspaces/entities/member.entity"
import { IWorkspaceRepository } from "@/domain/workspaces/ports/workspace.repository"
import { RequireMember } from "@/domain/workspaces/use-cases/require-member.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IListMembersResult {
  me: IMember
  members: IMember[]
}

@injectable()
export class ListMembers {
  constructor(
    @inject(RequireMember) private readonly requireMember: RequireMember,
    @inject(TOKENS.WorkspaceRepository)
    private readonly repo: IWorkspaceRepository
  ) {}

  async execute(
    actor: IActor,
    workspaceId: string
  ): Promise<IListMembersResult> {
    const me = await this.requireMember.execute(workspaceId, actor.id, "viewer")
    const members = await this.repo.listMembers(workspaceId)

    return {
      me,
      members,
    }
  }
}
