import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import { IReadableDocument } from "@/domain/documents/entities/document-access.entity"
import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IGetDocumentCommand {
  actor: IActor
  workspaceId: string
  documentId: string
}

// One document for the viewer page
@injectable()
export class GetDocument {
  constructor(
    @inject(AllowedDocuments)
    private readonly allowedDocuments: AllowedDocuments,
    @inject(TOKENS.DocumentRepository)
    private readonly repo: IDocumentRepository
  ) {}

  async execute({
    actor,
    workspaceId,
    documentId,
  }: IGetDocumentCommand): Promise<IReadableDocument> {
    const scope = await this.allowedDocuments.execute({
      actor,
      workspaceId,
      minRole: "viewer",
    })

    // Not allowed looks the same as missing
    const document = await this.repo.findReadable(scope, documentId)
    if (!document) throw new AppError("NOT_FOUND", 404, "Document not found")

    return document
  }
}
