import { IActor } from "@/domain/shared/actor"
import { IMember } from "@/domain/workspaces/entities/member.entity"
import { IWorkspaceRepository } from "@/domain/workspaces/ports/workspace.repository"
import { RequireMember } from "@/domain/workspaces/use-cases/require-member.use-case"

export interface IListMembersResult {
  me: IMember
  members: IMember[]
}

export class ListMembers {
  constructor(
    private readonly requireMember: RequireMember,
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
