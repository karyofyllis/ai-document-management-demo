import { IActor } from "@/domain/shared/actor"
import { IDocumentGrant } from "@/domain/documents/entities/document-access.entity"
import { TDocumentVisibility } from "@/domain/documents/entities/document.entity"
import { FolderAccess } from "@/domain/documents/lib/folder-access"
import { validateGrants } from "@/domain/documents/lib/validate-grants"
import { IFolderRepository } from "@/domain/documents/ports/folder.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { IWorkspaceRepository } from "@/domain/workspaces/ports/workspace.repository"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IUpdateFolderSharingRequest {
  visibility: TDocumentVisibility
  grants: IDocumentGrant[]
}

// Stops inheriting and cascades to every inheriting folder and document below
@injectable()
export class UpdateFolderSharing {
  constructor(
    @inject(AllowedDocuments)
    private readonly allowedDocuments: AllowedDocuments,
    @inject(FolderAccess) private readonly folderAccess: FolderAccess,
    @inject(TOKENS.FolderRepository) private readonly repo: IFolderRepository,
    @inject(TOKENS.WorkspaceRepository)
    private readonly workspaceRepo: IWorkspaceRepository
  ) {}

  async execute(
    actor: IActor,
    workspaceId: string,
    id: string,
    request: IUpdateFolderSharingRequest
  ) {
    const scope = await this.allowedDocuments.execute(
      actor,
      workspaceId,
      "viewer"
    )

    await this.folderAccess.requireManageable(scope, id)
    const grants = await validateGrants(
      this.workspaceRepo,
      workspaceId,
      request.grants
    )

    await this.repo.updateSharing(workspaceId, id, request.visibility, grants)
  }
}
