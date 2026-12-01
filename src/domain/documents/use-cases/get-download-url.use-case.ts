import { AppError } from "@/domain/shared/app-error"
import { IActor } from "@/domain/shared/actor"
import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import {
  IStorageGateway,
  TContentDisposition,
} from "@/domain/documents/ports/storage.gateway"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"

export class GetDownloadUrl {
  constructor(
    private readonly allowedDocuments: AllowedDocuments,
    private readonly repo: IDocumentRepository,
    private readonly storage: IStorageGateway
  ) {}

  async execute(
    actor: IActor,
    workspaceId: string,
    documentId: string,
    disposition: TContentDisposition = "attachment"
  ): Promise<string> {
    const scope = await this.allowedDocuments.execute(
      actor,
      workspaceId,
      "viewer"
    )

    // Not allowed looks the same as missing
    const document = await this.repo.findReadable(scope, documentId)
    if (!document) throw new AppError("NOT_FOUND", 404, "Document not found")

    return await this.storage.createDownloadUrl(
      document.r2Key,
      document.title,
      disposition
    )
  }
}
