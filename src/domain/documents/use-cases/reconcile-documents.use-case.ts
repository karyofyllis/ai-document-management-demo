import { IDocumentQueueGateway } from "@/domain/documents/ports/document-queue.gateway"
import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { IStorageGateway } from "@/domain/documents/ports/storage.gateway"

export class ReconcileDocuments {
  constructor(
    private readonly repo: IDocumentRepository,
    private readonly storage: IStorageGateway,
    private readonly queue: IDocumentQueueGateway,
    private readonly stuckAfterMinutes: number
  ) {}

  // Returns the ids that were re-enqueued
  async execute(now: Date): Promise<string[]> {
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
