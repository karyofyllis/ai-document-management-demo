import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import { FolderAccess } from "@/domain/documents/lib/folder-access"
import { IFolderRepository } from "@/domain/documents/ports/folder.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IDeleteFolderCommand {
  actor: IActor
  workspaceId: string
  id: string
}

@injectable()
export class DeleteFolder {
  constructor(
    @inject(AllowedDocuments)
    private readonly allowedDocuments: AllowedDocuments,
    @inject(FolderAccess) private readonly folderAccess: FolderAccess,
    @inject(TOKENS.FolderRepository) private readonly repo: IFolderRepository
  ) {}

  async execute({ actor, workspaceId, id }: IDeleteFolderCommand) {
    const scope = await this.allowedDocuments.execute({
      actor,
      workspaceId,
      minRole: "member",
    })

    await this.folderAccess.requireManageable(scope, id)

    // Counts documents the user cannot see too, without saying what they are
    const deleted = await this.repo.deleteIfEmpty(workspaceId, id)
    if (!deleted) {
      throw new AppError("CONFLICT", 409, "This folder is not empty")
    }
  }
}
