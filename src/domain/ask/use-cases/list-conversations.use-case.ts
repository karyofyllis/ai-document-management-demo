import { IActor } from "@/domain/shared/actor"
import { IConversation } from "@/domain/ask/entities/conversation.entity"
import { IConversationRepository } from "@/domain/ask/ports/conversation.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export const CONVERSATIONS_LIST_LIMIT = 50

export interface IListConversationsCommand {
  actor: IActor
  workspaceId: string
}

// Conversations are private: only the author's own, newest first
@injectable()
export class ListConversations {
  constructor(
    @inject(AllowedDocuments)
    private readonly allowedDocuments: AllowedDocuments,
    @inject(TOKENS.ConversationRepository)
    private readonly repo: IConversationRepository
  ) {}

  async execute({
    actor,
    workspaceId,
  }: IListConversationsCommand): Promise<IConversation[]> {
    const scope = await this.allowedDocuments.execute({
      actor,
      workspaceId,
      minRole: "viewer",
    })

    return await this.repo.listOwned(
      scope.workspaceId,
      scope.userId,
      CONVERSATIONS_LIST_LIMIT
    )
  }
}
