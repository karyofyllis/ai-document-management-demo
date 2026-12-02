import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import {
  isValidFolderName,
  normalizeFolderName,
} from "@/domain/documents/entities/folder.entity"
import { FolderAccess } from "@/domain/documents/lib/folder-access"
import { IFolderRepository } from "@/domain/documents/ports/folder.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IRenameFolderCommand {
  actor: IActor
  workspaceId: string
  id: string
  name: string
}

@injectable()
export class RenameFolder {
  constructor(
    @inject(AllowedDocuments)
    private readonly allowedDocuments: AllowedDocuments,
    @inject(FolderAccess) private readonly folderAccess: FolderAccess,
    @inject(TOKENS.FolderRepository) private readonly repo: IFolderRepository
  ) {}

  async execute({ actor, workspaceId, id, name }: IRenameFolderCommand) {
    const scope = await this.allowedDocuments.execute({
      actor,
      workspaceId,
      minRole: "member",
    })

    const normalized = normalizeFolderName(name)
    if (!isValidFolderName(normalized)) {
      throw new AppError("BAD_REQUEST", 400, "Use a name up to 100 characters")
    }

    await this.folderAccess.requireManageable(scope, id)
    await this.repo.rename(workspaceId, id, normalized)
  }
}
