import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import { FolderAccess } from "@/domain/documents/lib/folder-access"
import { IFolderRepository } from "@/domain/documents/ports/folder.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"

export class DeleteFolder {
  constructor(
    private readonly allowedDocuments: AllowedDocuments,
    private readonly folderAccess: FolderAccess,
    private readonly repo: IFolderRepository
  ) {}

  async execute(actor: IActor, workspaceId: string, id: string) {
    const scope = await this.allowedDocuments.execute(
      actor,
      workspaceId,
      "member"
    )

    await this.folderAccess.requireManageable(scope, id)

    // Counts documents the user cannot see too, without saying what they are
    const deleted = await this.repo.deleteIfEmpty(workspaceId, id)
    if (!deleted) {
      throw new AppError("CONFLICT", 409, "This folder is not empty")
    }
  }
}
