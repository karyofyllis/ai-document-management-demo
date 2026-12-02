import { createOpenAI } from "@ai-sdk/openai"
import { embedMany, EmbeddingModel } from "ai"
import { AppError } from "@/domain/shared/app-error"
import { IEmbeddingGateway } from "@/domain/documents/ports/embedding.gateway"
import { inject, injectable } from "@/domain/shared/di"
import { INFRA_TOKENS } from "@/infrastructure/tokens"

const BATCH_SIZE = 100

// USD per 1M input tokens
const PRICE_PER_MILLION: Record<string, number> = {
  "text-embedding-3-small": 0.02,
  "text-embedding-3-large": 0.13,
}

export interface IOpenAiEmbeddingConfig {
  apiKey: string
  model: string
  dimensions: number
}

@injectable()
export class OpenAiEmbeddingGateway implements IEmbeddingGateway {
  private readonly model: EmbeddingModel

  constructor(
    @inject(INFRA_TOKENS.OpenAiEmbeddingConfig)
    private readonly config: IOpenAiEmbeddingConfig
  ) {
    this.model = createOpenAI({ apiKey: config.apiKey }).embedding(config.model)
  }

  async embed(texts: string[]) {
    const startedAt = performance.now()
    const embeddings: number[][] = []
    let inputTokens = 0

    for (let i = 0; i < texts.length; i += BATCH_SIZE) {
      const result = await embedMany({
        model: this.model,
        values: texts.slice(i, i + BATCH_SIZE),
        dimensions: this.config.dimensions,
        maxRetries: 2,
      })

      embeddings.push(...result.embeddings)
      inputTokens += result.usage.tokens
    }

    const hasWrongSize = embeddings.some(
      (e) => e.length !== this.config.dimensions
    )
    if (embeddings.length !== texts.length || hasWrongSize) {
      throw new AppError(
        "INTERNAL",
        502,
        "The embedding service returned unexpected data"
      )
    }

    const pricePerMillion = PRICE_PER_MILLION[this.config.model] ?? 0

    return {
      embeddings,
      model: this.config.model,
      inputTokens,
      costUsd: (inputTokens / 1_000_000) * pricePerMillion,
      latencyMs: Math.round(performance.now() - startedAt),
    }
  }
}
