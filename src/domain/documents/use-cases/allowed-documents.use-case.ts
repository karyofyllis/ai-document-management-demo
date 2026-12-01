import { IActor } from "@/domain/shared/actor"
import {
  IReaderScope,
  toReaderScope,
} from "@/domain/documents/entities/document-access.entity"
import { TWorkspaceRole } from "@/domain/workspaces/entities/member.entity"
import { RequireMember } from "@/domain/workspaces/use-cases/require-member.use-case"

// Entry point for every document read: membership check, then the ACL scope
export class AllowedDocuments {
  constructor(private readonly requireMember: RequireMember) {}

  async execute(
    actor: IActor,
    workspaceId: string,
    minRole: TWorkspaceRole
  ): Promise<IReaderScope> {
    const member = await this.requireMember.execute(
      workspaceId,
      actor.id,
      minRole
    )

    return toReaderScope(member)
  }
}
