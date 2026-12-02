import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { IThumbnailGateway } from "@/domain/documents/ports/thumbnail.gateway"
import { GenerateThumbnail } from "@/domain/documents/use-cases/generate-thumbnail.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

const BATCH_SIZE = 50

export interface IThumbnailFailure {
  documentId: string
  message: string
}

export interface IBackfillThumbnailsResult {
  created: number
  failures: IThumbnailFailure[]
}

// Previews for documents uploaded before thumbnails existed. Safe to re-run
@injectable()
export class BackfillThumbnails {
  constructor(
    @inject(TOKENS.DocumentRepository)
    private readonly repo: IDocumentRepository,
    @inject(TOKENS.ThumbnailGateway)
    private readonly thumbnails: IThumbnailGateway,
    @inject(GenerateThumbnail)
    private readonly generateThumbnail: GenerateThumbnail
  ) {}

  async execute(): Promise<IBackfillThumbnailsResult> {
    const failures: IThumbnailFailure[] = []
    const failedIds = new Set<string>()
    let created = 0

    while (true) {
      // Failed ones stay without a key, so ask for enough to get past them
      const batch = await this.repo.listMissingThumbnails(
        [...this.thumbnails.mimeTypes],
        BATCH_SIZE + failedIds.size
      )
      const pending = batch.filter((d) => !failedIds.has(d.id))
      if (pending.length === 0) break

      for (const ref of pending) {
        try {
          const outcome = await this.generateThumbnail.execute({
            documentId: ref.id,
            workspaceId: ref.workspaceId,
          })

          if (outcome === "created") created += 1
          else failedIds.add(ref.id)
        } catch (error) {
          failedIds.add(ref.id)
          failures.push({
            documentId: ref.id,
            message: error instanceof Error ? error.message : String(error),
          })
        }
      }
    }

    return {
      created,
      failures,
    }
  }
}
