import { IRetrievedChunk } from "@/domain/ask/entities/source.entity"

export interface IFuseOptions {
  k?: number
  limit?: number
}

// Each list is best-first. score = sum of 1 / (k + rank) over the lists
export const fuseRankings = (
  lists: IRetrievedChunk[][],
  options?: IFuseOptions
): IRetrievedChunk[] => {
  const { k = 60, limit = 8 } = options ?? {}
  const scores = new Map<string, { chunk: IRetrievedChunk; score: number }>()

  lists.forEach((list) => {
    list.forEach((chunk, index) => {
      const entry = scores.get(chunk.chunkId) ?? { chunk, score: 0 }

      entry.score += 1 / (k + index + 1)
      scores.set(chunk.chunkId, entry)
    })
  })

  return [...scores.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.chunk)
}
