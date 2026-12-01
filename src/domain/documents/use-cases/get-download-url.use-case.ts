import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { IStorageGateway } from "@/domain/documents/ports/storage.gateway"
import { RequireMember } from "@/domain/workspaces/use-cases/require-member.use-case"

export class GetDownloadUrl {
  constructor(
    private readonly requireMember: RequireMember,
    private readonly repo: IDocumentRepository,
    private readonly storage: IStorageGateway
  ) {}

  async execute(
    actor: IActor,
    workspaceId: string,
    documentId: string
  ): Promise<string> {
    await this.requireMember.execute(workspaceId, actor.id, "viewer")

    const document = await this.repo.findById(workspaceId, documentId)
    if (!document) throw new AppError("NOT_FOUND", 404, "Document not found")

    return await this.storage.createDownloadUrl(document.r2Key, document.title)
  }
}
