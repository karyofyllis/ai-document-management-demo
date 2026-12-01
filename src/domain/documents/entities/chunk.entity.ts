export interface IChunkDraft {
  ordinal: number
  page: number | null
  content: string
  tokenCount: number
}

export interface IChunkWithEmbedding extends IChunkDraft {
  embedding: number[]
}
