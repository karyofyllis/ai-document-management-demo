import { IActor } from "@/domain/shared/actor"
import { IReadableDocument } from "@/domain/documents/entities/document-access.entity"
import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"

export class ListDocuments {
  constructor(
    private readonly allowedDocuments: AllowedDocuments,
    private readonly repo: IDocumentRepository
  ) {}

  async execute(
    actor: IActor,
    workspaceId: string
  ): Promise<IReadableDocument[]> {
    const scope = await this.allowedDocuments.execute(
      actor,
      workspaceId,
      "viewer"
    )

    return await this.repo.listReadable(scope)
  }
}
