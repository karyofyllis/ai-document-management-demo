import { AppError } from "@/domain/shared/app-error"
import { isUuid } from "@/domain/shared/ids"
import { IReaderScope } from "@/domain/documents/entities/document-access.entity"
import {
  canAddTo,
  canManageFolder,
  canReadFolder,
  IVisibleFolder,
} from "@/domain/documents/entities/folder.entity"
import { IFolderRepository } from "@/domain/documents/ports/folder.repository"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

const notFound = () => new AppError("NOT_FOUND", 404, "Folder not found")

// Folder checks shared by the use cases: 404 when not readable, 403 when not allowed
@injectable()
export class FolderAccess {
  constructor(
    @inject(TOKENS.FolderRepository) private readonly repo: IFolderRepository
  ) {}

  async listVisible(scope: IReaderScope): Promise<IVisibleFolder[]> {
    const rows = await this.repo.listVisible(scope)

    return rows.map((f) => ({ ...f, canAdd: canAddTo(scope, f) }))
  }

  // Readable, or on the path to something readable (lets a reader open it)
  async requireVisible(scope: IReaderScope, id: string) {
    if (!isUuid(id)) throw notFound()

    const folders = await this.listVisible(scope)
    const folder = folders.find((f) => f.id === id)
    if (!folder) throw notFound()

    return folder
  }

  async requireReadable(scope: IReaderScope, id: string) {
    if (!isUuid(id)) throw notFound()

    const folder = await this.repo.findById(scope.workspaceId, id)
    if (!folder) throw notFound()

    const grants = await this.repo.findGrants(scope.workspaceId, id)
    if (!canReadFolder(scope, folder, grants)) throw notFound()

    const canManage = canManageFolder(scope, folder, grants)
    const visible = { ...folder, canRead: true, canManage }

    return { ...visible, canAdd: canAddTo(scope, visible) }
  }

  async requireManageable(scope: IReaderScope, id: string) {
    const folder = await this.requireReadable(scope, id)
    if (!folder.canManage) {
      throw new AppError("FORBIDDEN", 403, "You cannot change this folder")
    }

    return folder
  }

  // null = workspace root
  async requireAddable(scope: IReaderScope, id: string | null) {
    const folder = id === null ? null : await this.requireReadable(scope, id)

    if (!canAddTo(scope, folder)) {
      throw new AppError("FORBIDDEN", 403, "You cannot add to this folder")
    }

    return folder
  }
}
