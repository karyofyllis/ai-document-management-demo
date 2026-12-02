import { IActor } from "@/domain/shared/actor"
import { IDocumentGrant } from "@/domain/documents/entities/document-access.entity"
import { TDocumentVisibility } from "@/domain/documents/entities/document.entity"
import { FolderAccess } from "@/domain/documents/lib/folder-access"
import { IFolderRepository } from "@/domain/documents/ports/folder.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IFolderSharing {
  folderId: string
  name: string
  createdBy: string
  visibility: TDocumentVisibility
  grants: IDocumentGrant[]
  inheritsAcl: boolean
  // null at the workspace root, where there is nothing to inherit
  parentName: string | null
}

export interface IGetFolderSharingCommand {
  actor: IActor
  workspaceId: string
  id: string
}

@injectable()
export class GetFolderSharing {
  constructor(
    @inject(AllowedDocuments)
    private readonly allowedDocuments: AllowedDocuments,
    @inject(FolderAccess) private readonly folderAccess: FolderAccess,
    @inject(TOKENS.FolderRepository) private readonly repo: IFolderRepository
  ) {}

  async execute({
    actor,
    workspaceId,
    id,
  }: IGetFolderSharingCommand): Promise<IFolderSharing> {
    const scope = await this.allowedDocuments.execute({
      actor,
      workspaceId,
      minRole: "viewer",
    })

    const folder = await this.folderAccess.requireManageable(scope, id)
    const grants = await this.repo.findGrants(workspaceId, id)
    const parent = folder.parentId
      ? await this.repo.findById(workspaceId, folder.parentId)
      : null

    return {
      folderId: folder.id,
      name: folder.name,
      createdBy: folder.createdBy,
      visibility: folder.visibility,
      grants,
      inheritsAcl: folder.inheritsAcl,
      parentName: parent?.name ?? null,
    }
  }
}
