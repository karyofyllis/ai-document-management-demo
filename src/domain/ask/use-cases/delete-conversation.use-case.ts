import { IActor } from "@/domain/shared/actor"
import { AppError } from "@/domain/shared/app-error"
import { isConversationId } from "@/domain/ask/entities/conversation.entity"
import { IConversationRepository } from "@/domain/ask/ports/conversation.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"

export class DeleteConversation {
  constructor(
    private readonly allowedDocuments: AllowedDocuments,
    private readonly repo: IConversationRepository
  ) {}

  async execute(actor: IActor, workspaceId: string, id: string) {
    const scope = await this.allowedDocuments.execute(
      actor,
      workspaceId,
      "viewer"
    )
    if (!isConversationId(id)) {
      throw new AppError("NOT_FOUND", 404, "Conversation not found")
    }

    const deleted = await this.repo.deleteOwned(
      scope.workspaceId,
      scope.userId,
      id
    )
    if (!deleted) {
      throw new AppError("NOT_FOUND", 404, "Conversation not found")
    }
  }
}
