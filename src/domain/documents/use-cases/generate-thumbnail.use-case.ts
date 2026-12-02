import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { IStorageGateway } from "@/domain/documents/ports/storage.gateway"
import { IThumbnailGateway } from "@/domain/documents/ports/thumbnail.gateway"

export interface IGenerateThumbnailCommand {
  documentId: string
  workspaceId: string
}

export type TGenerateThumbnailOutcome = "created" | "skipped" | "unsupported"

export const THUMBNAIL_CONTENT_TYPE = "image/webp"

// One fixed key per document, so a re-run overwrites instead of adding files
export const thumbnailKeyOf = (workspaceId: string, documentId: string) =>
  `thumbnails/${workspaceId}/${documentId}.webp`

export class GenerateThumbnail {
  constructor(
    private readonly repo: IDocumentRepository,
    private readonly storage: IStorageGateway,
    private readonly thumbnails: IThumbnailGateway
  ) {}

  async execute({
    documentId,
    workspaceId,
  }: IGenerateThumbnailCommand): Promise<TGenerateThumbnailOutcome> {
    const document = await this.repo.findById(workspaceId, documentId)
    if (!document || document.thumbnailKey) return "skipped"
    if (!this.thumbnails.mimeTypes.includes(document.mimeType)) {
      return "unsupported"
    }

    const bytes = await this.storage.getObject(document.r2Key)
    const image = await this.thumbnails.render(bytes, document.mimeType)
    const key = thumbnailKeyOf(workspaceId, documentId)

    await this.storage.putObject(key, image, THUMBNAIL_CONTENT_TYPE)
    await this.repo.setThumbnail(workspaceId, documentId, key)

    return "created"
  }
}
