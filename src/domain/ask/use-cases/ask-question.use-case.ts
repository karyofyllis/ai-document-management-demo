import { IActor } from "@/domain/shared/actor"
import { AppError } from "@/domain/shared/app-error"
import { ICitation, toCitation } from "@/domain/ask/entities/source.entity"
import {
  ASK_INSTRUCTIONS,
  buildAskPrompt,
  NOT_FOUND_ANSWER,
} from "@/domain/ask/lib/build-prompt"
import { fuseRankings } from "@/domain/ask/lib/reciprocal-rank-fusion"
import {
  IChatModelGateway,
  IChatStream,
} from "@/domain/ask/ports/chat-model.gateway"
import { IRetrieverGateway } from "@/domain/ask/ports/retriever.gateway"
import { IReaderScope } from "@/domain/documents/entities/document-access.entity"
import { IEmbeddingGateway } from "@/domain/documents/ports/embedding.gateway"
import { ILlmUsageRepository } from "@/domain/documents/ports/llm-usage.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"

export const ASK_QUESTION_MAX_LENGTH = 2000

const CANDIDATES_PER_SEARCH = 20
const SOURCES_LIMIT = 8
const RRF_K = 60

export interface IAskAnswer {
  citations: ICitation[]
  textStream: AsyncIterable<string>
}

async function* single(text: string) {
  yield text
}

export class AskQuestion {
  constructor(
    private readonly allowedDocuments: AllowedDocuments,
    private readonly embeddings: IEmbeddingGateway,
    private readonly retriever: IRetrieverGateway,
    private readonly chatModel: IChatModelGateway,
    private readonly usageRepo: ILlmUsageRepository
  ) {}

  async execute(
    actor: IActor,
    workspaceId: string,
    question: string,
    abortSignal?: AbortSignal
  ): Promise<IAskAnswer> {
    const scope = await this.allowedDocuments.execute(
      actor,
      workspaceId,
      "viewer"
    )

    const trimmed = question.trim()
    if (!trimmed || trimmed.length > ASK_QUESTION_MAX_LENGTH) {
      throw new AppError(
        "BAD_REQUEST",
        400,
        "Ask a question up to 2000 characters"
      )
    }

    const embedded = await this.embeddings.embed([trimmed])
    await this.recordUsage({
      workspaceId,
      userId: scope.userId,
      kind: "embed",
      model: embedded.model,
      inputTokens: embedded.inputTokens,
      outputTokens: 0,
      costUsd: embedded.costUsd,
      latencyMs: embedded.latencyMs,
    })

    // Both searches filter by the reader's ACL inside the query
    const [byVector, byText] = await Promise.all([
      this.retriever.vectorSearch(
        scope,
        embedded.embeddings[0],
        CANDIDATES_PER_SEARCH
      ),
      this.retriever.textSearch(scope, trimmed, CANDIDATES_PER_SEARCH),
    ])
    const sources = fuseRankings([byVector, byText], {
      k: RRF_K,
      limit: SOURCES_LIMIT,
    })

    if (sources.length === 0) {
      return { citations: [], textStream: single(NOT_FOUND_ANSWER) }
    }

    const chat = this.chatModel.stream({
      instructions: ASK_INSTRUCTIONS,
      prompt: buildAskPrompt(trimmed, sources),
      abortSignal,
    })

    return {
      citations: sources.map((s, index) => toCitation(s, index + 1)),
      textStream: this.recordChatUsageAfter(chat, scope),
    }
  }

  // Runs the finally block on completion, error and when the reader stops early
  private async *recordChatUsageAfter(chat: IChatStream, scope: IReaderScope) {
    try {
      yield* chat.textStream
    } finally {
      const usage = await chat.usage.catch(() => null)

      if (usage) {
        await this.recordUsage({
          workspaceId: scope.workspaceId,
          userId: scope.userId,
          kind: "chat",
          ...usage,
        })
      }
    }
  }

  // Usage is bookkeeping: a failed insert must not break the answer
  private async recordUsage(
    input: Parameters<ILlmUsageRepository["record"]>[0]
  ) {
    await this.usageRepo.record(input).catch(() => undefined)
  }
}
