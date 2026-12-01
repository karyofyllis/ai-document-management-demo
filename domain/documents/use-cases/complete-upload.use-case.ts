import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import { IDocument } from "@/domain/documents/entities/document.entity"
import { IDocumentQueueGateway } from "@/domain/documents/ports/document-queue.gateway"
import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { IStorageGateway } from "@/domain/documents/ports/storage.gateway"
import { RequireMember } from "@/domain/workspaces/use-cases/require-member.use-case"

export class CompleteUpload {
  constructor(
    private readonly requireMember: RequireMember,
    private readonly repo: IDocumentRepository,
    private readonly storage: IStorageGateway,
    private readonly queue: IDocumentQueueGateway
  ) {}

  async execute(
    actor: IActor,
    workspaceId: string,
    documentId: string
  ): Promise<IDocument> {
    await this.requireMember.execute(workspaceId, actor.id, "member")

    const document = await this.repo.findById(workspaceId, documentId)
    if (!document) throw new AppError("NOT_FOUND", 404, "Document not found")

    // Already picked up by the worker: nothing to do
    if (document.status !== "uploaded") return document

    const stored = await this.storage.head(document.r2Key)
    if (!stored) {
      throw new AppError("CONFLICT", 409, "The file has not been uploaded yet")
    }
    if (stored.sizeBytes !== document.sizeBytes) {
      throw new AppError("BAD_REQUEST", 400, "The uploaded file size differs")
    }

    await this.queue.enqueueProcessing({
      documentId: document.id,
      workspaceId,
    })

    return document
  }
}
