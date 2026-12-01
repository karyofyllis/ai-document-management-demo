import { IRetrievedChunk } from "@/domain/ask/entities/source.entity"
import {
  IChatModelGateway,
  IChatStreamInput,
} from "@/domain/ask/ports/chat-model.gateway"
import { IRetrieverGateway } from "@/domain/ask/ports/retriever.gateway"
import {
  canReadDocument,
  IReaderScope,
} from "@/domain/documents/entities/document-access.entity"
import { FakeDocumentRepository } from "@/domain/documents/testing/fakes"

export const makeChunk = (
  documentId: string,
  ordinal: number,
  content: string
): IRetrievedChunk => ({
  chunkId: `${documentId}#${ordinal}`,
  documentId,
  title: `${documentId}.pdf`,
  page: ordinal + 1,
  ordinal,
  content,
})

// Same ACL as the SQL: only chunks of documents the reader can read
export class FakeRetriever implements IRetrieverGateway {
  chunks: IRetrievedChunk[] = []
  scopes: IReaderScope[] = []

  constructor(private readonly repo: FakeDocumentRepository) {}

  private readable(scope: IReaderScope) {
    this.scopes.push(scope)

    return this.chunks.filter((c) => {
      const document = this.repo.documents.find((d) => d.id === c.documentId)
      if (!document) return false

      return canReadDocument(
        scope,
        document,
        this.repo.grants.get(document.id) ?? []
      )
    })
  }

  async vectorSearch(scope: IReaderScope, _embedding: number[], limit: number) {
    return this.readable(scope).slice(0, limit)
  }

  async textSearch(scope: IReaderScope, query: string, limit: number) {
    const words = query.toLowerCase().split(/\s+/)

    return this.readable(scope)
      .filter((c) => words.some((w) => c.content.toLowerCase().includes(w)))
      .reverse()
      .slice(0, limit)
  }
}

export class FakeChatModel implements IChatModelGateway {
  calls: IChatStreamInput[] = []
  answer = ["The answer ", "is 42 [1]."]

  stream(input: IChatStreamInput) {
    this.calls.push(input)

    const parts = this.answer

    async function* textStream() {
      yield* parts
    }

    return {
      textStream: textStream(),
      usage: Promise.resolve({
        model: "fake-chat",
        inputTokens: 100,
        outputTokens: 20,
        costUsd: 0.001,
        latencyMs: 50,
      }),
    }
  }
}
