import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IResetDocumentSharingCommand {
  actor: IActor
  workspaceId: string
  documentId: string
}

@injectable()
export class ResetDocumentSharing {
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
  }: IResetDocumentSharingCommand) {
    const scope = await this.allowedDocuments.execute({
      actor,
      workspaceId,
      minRole: "viewer",
    })

    const document = await this.repo.findReadable(scope, documentId)
    if (!document) throw new AppError("NOT_FOUND", 404, "Document not found")
    if (!document.canManage) {
      throw new AppError("FORBIDDEN", 403, "You cannot share this document")
    }
    if (!document.folderId) {
      throw new AppError(
        "BAD_REQUEST",
        400,
        "A document outside folders has nothing to inherit"
      )
    }

    await this.repo.resetSharing(workspaceId, documentId)
  }
}
