import {
  ICitation,
  IRetrievedChunk,
  toCitation,
} from "@/domain/ask/entities/source.entity"

// The [n] numbers of one turn: the first search and every agent search continue the same list
export class TurnCitations {
  private readonly byChunk = new Map<string, ICitation>()

  get list() {
    return [...this.byChunk.values()]
  }

  // A chunk found twice keeps its first number
  add(chunks: IRetrievedChunk[]) {
    return chunks.map((chunk) => {
      const known = this.byChunk.get(chunk.chunkId)
      if (known) return known

      const citation = toCitation(chunk, this.byChunk.size + 1)
      this.byChunk.set(chunk.chunkId, citation)

      return citation
    })
  }
}
