import { AppError } from "@/domain/shared/app-error"
import {
  hasMinRole,
  IMember,
  TWorkspaceRole,
} from "@/domain/workspaces/entities/member.entity"
import { IWorkspaceRepository } from "@/domain/workspaces/ports/workspace.repository"

export class RequireMember {
  constructor(private readonly repo: IWorkspaceRepository) {}

  async execute(
    workspaceId: string,
    userId: string,
    minRole: TWorkspaceRole
  ): Promise<IMember> {
    const member = await this.repo.findMember(workspaceId, userId)

    // Non-members must not learn that the workspace exists
    if (!member) throw new AppError("NOT_FOUND", 404, "Workspace not found")
    if (!hasMinRole(member.role, minRole)) {
      throw new AppError("FORBIDDEN", 403, "Your role does not allow this")
    }

    return member
  }
}
