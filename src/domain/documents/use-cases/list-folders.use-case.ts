import { IActor } from "@/domain/shared/actor"
import { IVisibleFolder } from "@/domain/documents/entities/folder.entity"
import { FolderAccess } from "@/domain/documents/lib/folder-access"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { inject, injectable } from "@/domain/shared/di"

export interface IListFoldersCommand {
  actor: IActor
  workspaceId: string
}

// The whole tree the reader may see, flat: the client builds breadcrumbs and pickers
@injectable()
export class ListFolders {
  constructor(
    @inject(AllowedDocuments)
    private readonly allowedDocuments: AllowedDocuments,
    @inject(FolderAccess) private readonly folderAccess: FolderAccess
  ) {}

  async execute({
    actor,
    workspaceId,
  }: IListFoldersCommand): Promise<IVisibleFolder[]> {
    const scope = await this.allowedDocuments.execute({
      actor,
      workspaceId,
      minRole: "viewer",
    })

    return await this.folderAccess.listVisible(scope)
  }
}
