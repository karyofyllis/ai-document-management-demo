import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import {
  FOLDER_MAX_DEPTH,
  IFolder,
  isValidFolderName,
  normalizeFolderName,
} from "@/domain/documents/entities/folder.entity"
import { FolderAccess } from "@/domain/documents/lib/folder-access"
import { IFolderRepository } from "@/domain/documents/ports/folder.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"

export interface ICreateFolderRequest {
  name: string
  // null = workspace root
  parentId: string | null
}

export class CreateFolder {
  constructor(
    private readonly allowedDocuments: AllowedDocuments,
    private readonly folderAccess: FolderAccess,
    private readonly repo: IFolderRepository
  ) {}

  async execute(
    actor: IActor,
    workspaceId: string,
    request: ICreateFolderRequest
  ): Promise<IFolder> {
    const scope = await this.allowedDocuments.execute(
      actor,
      workspaceId,
      "member"
    )

    const name = normalizeFolderName(request.name)
    if (!isValidFolderName(name)) {
      throw new AppError("BAD_REQUEST", 400, "Use a name up to 100 characters")
    }

    await this.folderAccess.requireAddable(scope, request.parentId)

    if (request.parentId) {
      const path = await this.repo.findPath(workspaceId, request.parentId)
      if (path.length + 1 > FOLDER_MAX_DEPTH) {
        throw new AppError("BAD_REQUEST", 400, "Folders can be 10 levels deep")
      }
    }

    return await this.repo.create({
      workspaceId,
      parentId: request.parentId,
      name,
      createdBy: actor.id,
    })
  }
}
