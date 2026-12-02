import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { IStorageGateway } from "@/domain/documents/ports/storage.gateway"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { THUMBNAIL_CONTENT_TYPE } from "@/domain/documents/use-cases/generate-thumbnail.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IThumbnail {
  // Lazy, so a cached copy (same version) skips the storage read
  read: () => Promise<Uint8Array>
  contentType: string
  // Changes when the document changes, for HTTP caching
  version: string
}

export interface IGetThumbnailCommand {
  actor: IActor
  workspaceId: string
  documentId: string
}

@injectable()
export class GetThumbnail {
  constructor(
    @inject(AllowedDocuments)
    private readonly allowedDocuments: AllowedDocuments,
    @inject(TOKENS.DocumentRepository)
    private readonly repo: IDocumentRepository,
    @inject(TOKENS.StorageGateway) private readonly storage: IStorageGateway
  ) {}

  async execute({
    actor,
    workspaceId,
    documentId,
  }: IGetThumbnailCommand): Promise<IThumbnail> {
    const scope = await this.allowedDocuments.execute({
      actor,
      workspaceId,
      minRole: "viewer",
    })

    // Not allowed looks the same as missing
    const document = await this.repo.findReadable(scope, documentId)
    if (!document?.thumbnailKey) {
      throw new AppError("NOT_FOUND", 404, "Thumbnail not found")
    }

    const key = document.thumbnailKey

    return {
      read: () => this.storage.getObject(key),
      contentType: THUMBNAIL_CONTENT_TYPE,
      version: `${document.id}-${document.updatedAt.getTime()}`,
    }
  }
}
