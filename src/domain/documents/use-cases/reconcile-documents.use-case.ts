import { IDocumentQueueGateway } from "@/domain/documents/ports/document-queue.gateway"
import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { IStorageGateway } from "@/domain/documents/ports/storage.gateway"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IReconcileDocumentsCommand {
  now: Date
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

  // Returns the ids that were re-enqueued
  async execute({ now }: IReconcileDocumentsCommand): Promise<string[]> {
    const updatedBefore = new Date(
      now.getTime() - this.stuckAfterMinutes * 60_000
    )
    const stuck = await this.repo.findStuck(updatedBefore)
    const requeued: string[] = []

    for (const document of stuck) {
      // An `uploaded` row whose PUT never arrived has nothing to process
      if (document.status === "uploaded") {
        const full = await this.repo.findById(document.workspaceId, document.id)
        if (!full) continue

        const stored = await this.storage.head(full.r2Key)
        if (stored?.sizeBytes !== full.sizeBytes) continue
      }

      await this.queue.requeueProcessing({
        documentId: document.id,
        workspaceId: document.workspaceId,
      })
      requeued.push(document.id)
    }

    return requeued
  }
}
