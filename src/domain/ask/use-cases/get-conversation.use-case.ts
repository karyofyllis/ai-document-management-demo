import { IActor } from "@/domain/shared/actor"
import { AppError } from "@/domain/shared/app-error"
import {
  IConversationView,
  isConversationId,
  toStoredCitations,
} from "@/domain/ask/entities/conversation.entity"
import { IAgentActionRepository } from "@/domain/agent/ports/agent-action.repository"
import { IConversationRepository } from "@/domain/ask/ports/conversation.repository"
import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IGetConversationCommand {
  actor: IActor
  workspaceId: string
  id: string
}

@injectable()
export class GetConversation {
  constructor(
    @inject(AllowedDocuments)
    private readonly allowedDocuments: AllowedDocuments,
    @inject(TOKENS.ConversationRepository)
    private readonly repo: IConversationRepository,
    @inject(TOKENS.DocumentRepository)
    private readonly documentRepo: IDocumentRepository,
    @inject(TOKENS.AgentActionRepository)
    private readonly actionRepo: IAgentActionRepository
  ) {}

  async execute({
    actor,
    workspaceId,
    id,
  }: IGetConversationCommand): Promise<IConversationView> {
    const scope = await this.allowedDocuments.execute({
      actor,
      workspaceId,
      minRole: "viewer",
    })
    if (!isConversationId(id)) {
      throw new AppError("NOT_FOUND", 404, "Conversation not found")
    }

    const conversation = await this.repo.findOwned(
      scope.workspaceId,
      scope.userId,
      id
    )
    if (!conversation) {
      throw new AppError("NOT_FOUND", 404, "Conversation not found")
    }

    const [turns, actions] = await Promise.all([
      this.repo.findTurns(scope.workspaceId, id),
      this.actionRepo.listForConversation(scope.workspaceId, id),
    ])

    // Access may have changed since the answer was written
    const citedIds = [
      ...new Set(turns.flatMap((t) => t.citations.map((c) => c.documentId))),
    ]
    const readableIds = new Set(
      citedIds.length > 0
        ? await this.documentRepo.findReadableIds(scope, citedIds)
        : []
    )

    return {
      ...conversation,
      turns: turns.map((t) => ({
        ...t,
        citations: toStoredCitations(t.citations, readableIds),
        actions: actions.filter((a) => a.turnId === t.id),
      })),
    }
  }
}
