import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import { FOLDER_MAX_DEPTH } from "@/domain/documents/entities/folder.entity"
import { FolderAccess } from "@/domain/documents/lib/folder-access"
import { IFolderRepository } from "@/domain/documents/ports/folder.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IMoveFolderCommand {
  actor: IActor
  workspaceId: string
  id: string
  parentId: string | null
}

@injectable()
export class MoveFolder {
  constructor(
    @inject(AllowedDocuments)
    private readonly allowedDocuments: AllowedDocuments,
    @inject(FolderAccess) private readonly folderAccess: FolderAccess,
    @inject(TOKENS.FolderRepository) private readonly repo: IFolderRepository
  ) {}

  async execute({ actor, workspaceId, id, parentId }: IMoveFolderCommand) {
    const scope = await this.allowedDocuments.execute({
      actor,
      workspaceId,
      minRole: "member",
    })

    const folder = await this.folderAccess.requireManageable(scope, id)
    if (folder.parentId === parentId) return

    await this.folderAccess.requireAddable(scope, parentId)

    if (parentId) {
      const targetPath = await this.repo.findPath(workspaceId, parentId)
      if (targetPath.includes(id)) {
        throw new AppError(
          "BAD_REQUEST",
          400,
          "A folder cannot move into itself"
        )
      }

      const height = await this.repo.subtreeHeight(workspaceId, id)
      if (targetPath.length + 1 + height > FOLDER_MAX_DEPTH) {
        throw new AppError("BAD_REQUEST", 400, "Folders can be 10 levels deep")
      }
    }

    await this.repo.move(workspaceId, id, parentId)
  }
}
