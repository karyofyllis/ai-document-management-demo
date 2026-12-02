import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import {
  isValidDocumentTitle,
  normalizeDocumentTitle,
} from "@/domain/documents/entities/document.entity"
import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IRenameDocumentCommand {
  actor: IActor
  workspaceId: string
  documentId: string
  title: string
}

@injectable()
export class RenameDocument {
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
    title,
  }: IRenameDocumentCommand) {
    const scope = await this.allowedDocuments.execute({
      actor,
      workspaceId,
      minRole: "member",
    })

    const normalized = normalizeDocumentTitle(title)
    if (!isValidDocumentTitle(normalized)) {
      throw new AppError("BAD_REQUEST", 400, "Use a name up to 200 characters")
    }

    const document = await this.repo.findReadable(scope, documentId)
    if (!document) throw new AppError("NOT_FOUND", 404, "Document not found")
    if (!document.canManage) {
      throw new AppError("FORBIDDEN", 403, "You cannot rename this document")
    }
    if (document.title === normalized) return

    await this.repo.rename(workspaceId, documentId, normalized)
  }
}
