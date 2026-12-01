import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import { FolderAccess } from "@/domain/documents/lib/folder-access"
import { IFolderRepository } from "@/domain/documents/ports/folder.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"

export class ResetFolderSharing {
  constructor(
    private readonly allowedDocuments: AllowedDocuments,
    private readonly folderAccess: FolderAccess,
    private readonly repo: IFolderRepository
  ) {}

  async execute(actor: IActor, workspaceId: string, id: string) {
    const scope = await this.allowedDocuments.execute(
      actor,
      workspaceId,
      "viewer"
    )

    const folder = await this.folderAccess.requireManageable(scope, id)
    if (!folder.parentId) {
      throw new AppError(
        "BAD_REQUEST",
        400,
        "A top-level folder has nothing to inherit"
      )
    }

    await this.repo.resetSharing(workspaceId, id)
  }
}
