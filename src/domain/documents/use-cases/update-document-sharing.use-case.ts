import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import { IDocumentGrant } from "@/domain/documents/entities/document-access.entity"
import { TDocumentVisibility } from "@/domain/documents/entities/document.entity"
import { validateGrants } from "@/domain/documents/lib/validate-grants"
import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { IWorkspaceRepository } from "@/domain/workspaces/ports/workspace.repository"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IUpdateDocumentSharingRequest {
  visibility: TDocumentVisibility
  grants: IDocumentGrant[]
}

export interface IUpdateDocumentSharingCommand {
  actor: IActor
  workspaceId: string
  documentId: string
  request: IUpdateDocumentSharingRequest
}

@injectable()
export class UpdateDocumentSharing {
  constructor(
    @inject(AllowedDocuments)
    private readonly allowedDocuments: AllowedDocuments,
    @inject(TOKENS.DocumentRepository)
    private readonly repo: IDocumentRepository,
    @inject(TOKENS.WorkspaceRepository)
    private readonly workspaceRepo: IWorkspaceRepository
  ) {}

  async execute({
    actor,
    workspaceId,
    documentId,
    request,
  }: IUpdateDocumentSharingCommand): Promise<void> {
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

    const grants = await validateGrants(
      this.workspaceRepo,
      workspaceId,
      request.grants
    )

    await this.repo.updateSharing(
      workspaceId,
      documentId,
      request.visibility,
      grants
    )
  }
}
