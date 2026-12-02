import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import { IDocument } from "@/domain/documents/entities/document.entity"
import { IDocumentQueueGateway } from "@/domain/documents/ports/document-queue.gateway"
import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { IStorageGateway } from "@/domain/documents/ports/storage.gateway"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface ICompleteUploadCommand {
  actor: IActor
  workspaceId: string
  documentId: string
}

@injectable()
export class CompleteUpload {
  constructor(
    @inject(AllowedDocuments)
    private readonly allowedDocuments: AllowedDocuments,
    @inject(TOKENS.DocumentRepository)
    private readonly repo: IDocumentRepository,
    @inject(TOKENS.StorageGateway) private readonly storage: IStorageGateway,
    @inject(TOKENS.DocumentQueueGateway)
    private readonly queue: IDocumentQueueGateway
  ) {}

  async execute({
    actor,
    workspaceId,
    documentId,
  }: ICompleteUploadCommand): Promise<IDocument> {
    const scope = await this.allowedDocuments.execute({
      actor,
      workspaceId,
      minRole: "member",
    })

    const document = await this.repo.findReadable(scope, documentId)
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
