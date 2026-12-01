export interface IRetrievedChunk {
  chunkId: string
  documentId: string
  title: string
  page: number | null
  ordinal: number
  content: string
}

// n matches the [n] marker the model writes in the answer
export interface ICitation {
  n: number
  documentId: string
  title: string
  page: number | null
  ordinal: number
}

export const toCitation = (chunk: IRetrievedChunk, n: number): ICitation => ({
  n,
  documentId: chunk.documentId,
  title: chunk.title,
  page: chunk.page,
  ordinal: chunk.ordinal,
})
