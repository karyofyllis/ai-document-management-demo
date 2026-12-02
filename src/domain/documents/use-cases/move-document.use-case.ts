import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import { FolderAccess } from "@/domain/documents/lib/folder-access"
import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IMoveDocumentCommand {
  actor: IActor
  workspaceId: string
  documentId: string
  folderId: string | null
}

// An inheriting document takes the target folder's access
@injectable()
export class MoveDocument {
  constructor(
    @inject(AllowedDocuments)
    private readonly allowedDocuments: AllowedDocuments,
    @inject(FolderAccess) private readonly folderAccess: FolderAccess,
    @inject(TOKENS.DocumentRepository)
    private readonly repo: IDocumentRepository
  ) {}

  async execute({
    actor,
    workspaceId,
    documentId,
    folderId,
  }: IMoveDocumentCommand) {
    const scope = await this.allowedDocuments.execute({
      actor,
      workspaceId,
      minRole: "member",
    })

    const document = await this.repo.findReadable(scope, documentId)
    if (!document) throw new AppError("NOT_FOUND", 404, "Document not found")
    if (!document.canManage) {
      throw new AppError("FORBIDDEN", 403, "You cannot move this document")
    }
    if (document.folderId === folderId) return

    await this.folderAccess.requireAddable(scope, folderId)
    await this.repo.move(workspaceId, documentId, folderId)
  }
}
