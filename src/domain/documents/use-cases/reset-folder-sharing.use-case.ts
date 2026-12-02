import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import { FolderAccess } from "@/domain/documents/lib/folder-access"
import { IFolderRepository } from "@/domain/documents/ports/folder.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IResetFolderSharingCommand {
  actor: IActor
  workspaceId: string
  id: string
}

@injectable()
export class ResetFolderSharing {
  constructor(
    @inject(AllowedDocuments)
    private readonly allowedDocuments: AllowedDocuments,
    @inject(FolderAccess) private readonly folderAccess: FolderAccess,
    @inject(TOKENS.FolderRepository) private readonly repo: IFolderRepository
  ) {}

  async execute({ actor, workspaceId, id }: IResetFolderSharingCommand) {
    const scope = await this.allowedDocuments.execute({
      actor,
      workspaceId,
      minRole: "viewer",
    })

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
