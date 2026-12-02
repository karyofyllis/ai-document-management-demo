import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import { IDocumentGrant } from "@/domain/documents/entities/document-access.entity"
import { TDocumentVisibility } from "@/domain/documents/entities/document.entity"
import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { IFolderRepository } from "@/domain/documents/ports/folder.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IDocumentSharing {
  documentId: string
  title: string
  uploadedBy: string
  visibility: TDocumentVisibility
  grants: IDocumentGrant[]
  inheritsAcl: boolean
  // null at the workspace root, where there is nothing to inherit
  folderName: string | null
}

export interface IGetDocumentSharingCommand {
  actor: IActor
  workspaceId: string
  documentId: string
}

@injectable()
export class GetDocumentSharing {
  constructor(
    @inject(AllowedDocuments)
    private readonly allowedDocuments: AllowedDocuments,
    @inject(TOKENS.DocumentRepository)
    private readonly repo: IDocumentRepository,
    @inject(TOKENS.FolderRepository)
    private readonly folderRepo: IFolderRepository
  ) {}

  async execute({
    actor,
    workspaceId,
    documentId,
  }: IGetDocumentSharingCommand): Promise<IDocumentSharing> {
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

    const grants = await this.repo.findGrants(workspaceId, documentId)
    const folder = document.folderId
      ? await this.folderRepo.findById(workspaceId, document.folderId)
      : null

    return {
      documentId: document.id,
      title: document.title,
      uploadedBy: document.uploadedBy,
      visibility: document.visibility,
      grants,
      inheritsAcl: document.inheritsAcl,
      folderName: folder?.name ?? null,
    }
  }
}
