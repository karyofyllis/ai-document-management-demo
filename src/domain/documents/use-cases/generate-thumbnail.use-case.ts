import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { IStorageGateway } from "@/domain/documents/ports/storage.gateway"
import { IThumbnailGateway } from "@/domain/documents/ports/thumbnail.gateway"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IGenerateThumbnailCommand {
  documentId: string
  workspaceId: string
  // The file, when the caller has already downloaded it
  bytes?: Uint8Array
}

export type TGenerateThumbnailOutcome = "created" | "skipped" | "unsupported"

export const THUMBNAIL_CONTENT_TYPE = "image/webp"

// One fixed key per document, so a re-run overwrites instead of adding files
export const thumbnailKeyOf = (workspaceId: string, documentId: string) =>
  `thumbnails/${workspaceId}/${documentId}.webp`

@injectable()
export class GenerateThumbnail {
  constructor(
    @inject(TOKENS.DocumentRepository)
    private readonly repo: IDocumentRepository,
    @inject(TOKENS.StorageGateway) private readonly storage: IStorageGateway,
    @inject(TOKENS.ThumbnailGateway)
    private readonly thumbnails: IThumbnailGateway
  ) {}

  async execute({
    documentId,
    workspaceId,
    bytes,
  }: IGenerateThumbnailCommand): Promise<TGenerateThumbnailOutcome> {
    const document = await this.repo.findById(workspaceId, documentId)
    if (!document || document.thumbnailKey) return "skipped"
    if (!this.thumbnails.mimeTypes.includes(document.mimeType)) {
      return "unsupported"
    }

    const file = bytes ?? (await this.storage.getObject(document.r2Key))
    const image = await this.thumbnails.render(file, document.mimeType)
    const key = thumbnailKeyOf(workspaceId, documentId)

    await this.storage.putObject(key, image, THUMBNAIL_CONTENT_TYPE)
    await this.repo.setThumbnail(workspaceId, documentId, key)

    return "created"
  }
}
