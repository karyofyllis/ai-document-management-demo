import { IActor } from "@/domain/shared/actor"
import { IConversation } from "@/domain/ask/entities/conversation.entity"
import { IConversationRepository } from "@/domain/ask/ports/conversation.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"

export const CONVERSATIONS_LIST_LIMIT = 50

// Conversations are private: only the author's own, newest first
export class ListConversations {
  constructor(
    private readonly allowedDocuments: AllowedDocuments,
    private readonly repo: IConversationRepository
  ) {}

  async execute(actor: IActor, workspaceId: string): Promise<IConversation[]> {
    const scope = await this.allowedDocuments.execute(
      actor,
      workspaceId,
      "viewer"
    )

    return await this.repo.listOwned(
      scope.workspaceId,
      scope.userId,
      CONVERSATIONS_LIST_LIMIT
    )
  }
}
