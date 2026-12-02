import { IRetrievedChunk } from "@/domain/ask/entities/source.entity"
import { fuseRankings } from "@/domain/ask/lib/reciprocal-rank-fusion"
import { IRetrieverGateway } from "@/domain/ask/ports/retriever.gateway"
import { IReaderScope } from "@/domain/documents/entities/document-access.entity"
import {
  EmbeddingFailedError,
  IEmbeddingGateway,
  IEmbeddingUsage,
} from "@/domain/documents/ports/embedding.gateway"
import { ILlmUsageRepository } from "@/domain/documents/ports/llm-usage.repository"
import { inject, injectable } from "@/domain/shared/di"
import { ILogger } from "@/domain/shared/ports/logger"
import { TOKENS } from "@/domain/shared/tokens"

const CANDIDATES_PER_SEARCH = 20
const RRF_K = 60

// Hybrid search used by Ask and by the agent's search tool; both filter by the reader's ACL in SQL
@injectable()
export class SearchSources {
  constructor(
    @inject(TOKENS.EmbeddingGateway)
    private readonly embeddings: IEmbeddingGateway,
    @inject(TOKENS.RetrieverGateway)
    private readonly retriever: IRetrieverGateway,
    @inject(TOKENS.LlmUsageRepository)
    private readonly usageRepo: ILlmUsageRepository,
    @inject(TOKENS.Logger) private readonly logger: ILogger
  ) {}

  async search(
    scope: IReaderScope,
    query: string,
    limit: number,
    abortSignal?: AbortSignal
  ): Promise<IRetrievedChunk[]> {
    const embedded = await this.embed(scope, query, abortSignal)

    const [byVector, byText] = await Promise.all([
      this.retriever.vectorSearch(
        scope,
        embedded.embeddings[0],
        CANDIDATES_PER_SEARCH
      ),
      this.retriever.textSearch(scope, query, CANDIDATES_PER_SEARCH),
    ])

    return fuseRankings([byVector, byText], { k: RRF_K, limit })
  }

  private async embed(
    scope: IReaderScope,
    query: string,
    abortSignal?: AbortSignal
  ) {
    // Usage is bookkeeping: a failed insert must not break the search
    const recordUsage = async (usage: IEmbeddingUsage) => {
      await this.usageRepo
        .record({
          workspaceId: scope.workspaceId,
          userId: scope.userId,
          kind: "embed",
          model: usage.model,
          inputTokens: usage.inputTokens,
          outputTokens: 0,
          costUsd: usage.costUsd,
          latencyMs: usage.latencyMs,
        })
        .catch((error) => {
          this.logger.warn("embed usage not recorded", {
            workspaceId: scope.workspaceId,
            error,
          })
        })
    }

    try {
      const embedded = await this.embeddings.embed([query], { abortSignal })

      await recordUsage(embedded)

      return embedded
    } catch (error) {
      if (error instanceof EmbeddingFailedError) await recordUsage(error.usage)
      throw error
    }
  }
}
