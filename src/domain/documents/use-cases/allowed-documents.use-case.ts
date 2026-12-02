import { IActor } from "@/domain/shared/actor"
import {
  IReaderScope,
  toReaderScope,
} from "@/domain/documents/entities/document-access.entity"
import { TWorkspaceRole } from "@/domain/workspaces/entities/member.entity"
import { RequireMember } from "@/domain/workspaces/use-cases/require-member.use-case"
import { inject, injectable } from "@/domain/shared/di"

export interface IAllowedDocumentsCommand {
  actor: IActor
  workspaceId: string
  minRole: TWorkspaceRole
}

// Entry point for every document read: membership check, then the ACL scope
@injectable()
export class AllowedDocuments {
  constructor(
    @inject(RequireMember) private readonly requireMember: RequireMember
  ) {}

  async execute({
    actor,
    workspaceId,
    minRole,
  }: IAllowedDocumentsCommand): Promise<IReaderScope> {
    const member = await this.requireMember.execute({
      workspaceId,
      userId: actor.id,
      minRole,
    })

    return toReaderScope(member)
  }
}
