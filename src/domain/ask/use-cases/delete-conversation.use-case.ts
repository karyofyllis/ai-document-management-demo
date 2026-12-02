import { IActor } from "@/domain/shared/actor"
import { AppError } from "@/domain/shared/app-error"
import { isConversationId } from "@/domain/ask/entities/conversation.entity"
import { IConversationRepository } from "@/domain/ask/ports/conversation.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IDeleteConversationCommand {
  actor: IActor
  workspaceId: string
  id: string
}

@injectable()
export class DeleteConversation {
  constructor(
    @inject(AllowedDocuments)
    private readonly allowedDocuments: AllowedDocuments,
    @inject(TOKENS.ConversationRepository)
    private readonly repo: IConversationRepository
  ) {}

  async execute({ actor, workspaceId, id }: IDeleteConversationCommand) {
    const scope = await this.allowedDocuments.execute({
      actor,
      workspaceId,
      minRole: "viewer",
    })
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
