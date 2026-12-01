import { IActor } from "@/domain/shared/actor"
import { IVisibleFolder } from "@/domain/documents/entities/folder.entity"
import { FolderAccess } from "@/domain/documents/lib/folder-access"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"

// The whole tree the reader may see, flat: the client builds breadcrumbs and pickers
export class ListFolders {
  constructor(
    private readonly allowedDocuments: AllowedDocuments,
    private readonly folderAccess: FolderAccess
  ) {}

  async execute(actor: IActor, workspaceId: string): Promise<IVisibleFolder[]> {
    const scope = await this.allowedDocuments.execute(
      actor,
      workspaceId,
      "viewer"
    )

    return await this.folderAccess.listVisible(scope)
  }
}
