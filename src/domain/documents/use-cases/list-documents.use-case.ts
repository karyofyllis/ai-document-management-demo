import { IActor } from "@/domain/shared/actor"
import { IDocument } from "@/domain/documents/entities/document.entity"
import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { RequireMember } from "@/domain/workspaces/use-cases/require-member.use-case"

// ACL filtering (restricted documents) arrives in Phase 4
export class ListDocuments {
  constructor(
    private readonly requireMember: RequireMember,
    private readonly repo: IDocumentRepository
  ) {}

  async execute(actor: IActor, workspaceId: string): Promise<IDocument[]> {
    await this.requireMember.execute(workspaceId, actor.id, "viewer")

    return await this.repo.list(workspaceId)
  }
}
