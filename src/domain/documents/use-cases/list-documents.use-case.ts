import { IActor } from "@/domain/shared/actor"
import { IReadableDocument } from "@/domain/documents/entities/document-access.entity"
import { FolderAccess } from "@/domain/documents/lib/folder-access"
import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"

export class ListDocuments {
  constructor(
    private readonly allowedDocuments: AllowedDocuments,
    private readonly folderAccess: FolderAccess,
    private readonly repo: IDocumentRepository
  ) {}

  // null = workspace root. A folder on the path to a shared document can be opened
  async execute(
    actor: IActor,
    workspaceId: string,
    folderId: string | null = null
  ): Promise<IReadableDocument[]> {
    const scope = await this.allowedDocuments.execute(
      actor,
      workspaceId,
      "viewer"
    )

    if (folderId) await this.folderAccess.requireVisible(scope, folderId)

    return await this.repo.listReadableIn(scope, folderId)
  }
}
