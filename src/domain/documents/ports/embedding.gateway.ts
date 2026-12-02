export interface IEmbeddingUsage {
  model: string
  inputTokens: number
  costUsd: number
  latencyMs: number
}

export interface IEmbeddingResult extends IEmbeddingUsage {
  embeddings: number[][]
}

export interface IEmbedOptions {
  abortSignal?: AbortSignal
}

// Thrown when a later batch fails: the earlier ones were already billed
export class EmbeddingFailedError extends Error {
  constructor(
    readonly usage: IEmbeddingUsage,
    options: { cause: unknown }
  ) {
    super("Embedding failed", options)
  }
}

export interface IEmbeddingGateway {
  // Same order as the input texts
  embed(texts: string[], options?: IEmbedOptions): Promise<IEmbeddingResult>
}
