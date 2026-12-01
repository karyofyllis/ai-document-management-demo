export interface IEmbeddingResult {
  embeddings: number[][]
  model: string
  inputTokens: number
  costUsd: number
  latencyMs: number
}

export interface IEmbeddingGateway {
  // Same order as the input texts
  embed(texts: string[]): Promise<IEmbeddingResult>
}
