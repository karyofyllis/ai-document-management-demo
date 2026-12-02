import { MAX_PROCESSING_ATTEMPTS } from "@/domain/documents/entities/document.entity"
import { IDocumentQueueGateway } from "@/domain/documents/ports/document-queue.gateway"
import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { IStorageGateway } from "@/domain/documents/ports/storage.gateway"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

// Upload URLs live for minutes: a day later the PUT is never coming
const ABANDONED_UPLOAD_AFTER_MS = 24 * 60 * 60_000

const GAVE_UP_ERROR = "Processing failed"

export interface IReconcileDocumentsCommand {
  now: Date
}

export interface IReconcileDocumentsResult {
  requeued: string[]
  failed: string[]
  deleted: string[]
}

@injectable()
export class ReconcileDocuments {
  constructor(
    @inject(TOKENS.DocumentRepository)
    private readonly repo: IDocumentRepository,
    @inject(TOKENS.StorageGateway) private readonly storage: IStorageGateway,
    @inject(TOKENS.DocumentQueueGateway)
    private readonly queue: IDocumentQueueGateway,
    @inject(TOKENS.ReconcileStuckAfterMinutes)
    private readonly stuckAfterMinutes: number
  ) {}

  async execute({
    now,
  }: IReconcileDocumentsCommand): Promise<IReconcileDocumentsResult> {
    const updatedBefore = new Date(
      now.getTime() - this.stuckAfterMinutes * 60_000
    )
    const stuck = await this.repo.findStuck(updatedBefore)
    const result: IReconcileDocumentsResult = {
      requeued: [],
      failed: [],
      deleted: [],
    }

    for (const document of stuck) {
      // An `uploaded` row whose PUT never arrived has nothing to process
      if (document.status === "uploaded") {
        const stored = await this.storage.head(document.r2Key)

        if (stored?.sizeBytes !== document.sizeBytes) {
          const age = now.getTime() - document.updatedAt.getTime()

          if (!stored && age > ABANDONED_UPLOAD_AFTER_MS) {
            await this.repo.deleteAbandonedUpload(
              document.workspaceId,
              document.id
            )
            result.deleted.push(document.id)
          }
          continue
        }
      }

      // Crashed the worker every time (OOM, native fault): stop retrying
      if (document.attempts >= MAX_PROCESSING_ATTEMPTS) {
        await this.repo.markFailed(
          document.workspaceId,
          document.id,
          GAVE_UP_ERROR
        )
        result.failed.push(document.id)
        continue
      }

      await this.queue.requeueProcessing({
        documentId: document.id,
        workspaceId: document.workspaceId,
      })
      result.requeued.push(document.id)
    }

    return result
  }
}
