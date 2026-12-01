import {
  IConversation,
  IConversationTurn,
} from "@/domain/ask/entities/conversation.entity"
import { IRetrievedChunk } from "@/domain/ask/entities/source.entity"
import {
  IChatModelGateway,
  IChatStreamInput,
} from "@/domain/ask/ports/chat-model.gateway"
import {
  IConversationRepository,
  ICreateConversationInput,
  IFinishTurnInput,
  IStartTurnInput,
} from "@/domain/ask/ports/conversation.repository"
import { IRetrieverGateway } from "@/domain/ask/ports/retriever.gateway"
import {
  canReadDocument,
  IReaderScope,
} from "@/domain/documents/entities/document-access.entity"
import { FakeDocumentRepository } from "@/domain/documents/testing/fakes"

// Stable uuid from a short label, so tests stay readable
export const makeConversationId = (label: string) =>
  `00000000-0000-4000-8000-${Buffer.from(label).toString("hex").padStart(12, "0").slice(-12)}`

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
  failAfterFirstPart = false

  stream(input: IChatStreamInput) {
    this.calls.push(input)

    const parts = this.answer
    const shouldFail = this.failAfterFirstPart

    async function* textStream() {
      yield parts[0]
      if (shouldFail) throw new Error("model down")

      yield* parts.slice(1)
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

export class FakeConversationRepository implements IConversationRepository {
  conversations: IConversation[] = []
  turns: (IConversationTurn & { workspaceId: string })[] = []

  async findById(id: string) {
    return this.conversations.find((c) => c.id === id) ?? null
  }

  async findOwned(workspaceId: string, userId: string, id: string) {
    return (
      this.conversations.find(
        (c) =>
          c.workspaceId === workspaceId && c.userId === userId && c.id === id
      ) ?? null
    )
  }

  async create(input: ICreateConversationInput) {
    const now = new Date()
    const conversation = { ...input, createdAt: now, updatedAt: now }

    this.conversations.push(conversation)

    return conversation
  }

  async listOwned(workspaceId: string, userId: string, limit: number) {
    return this.conversations
      .filter((c) => c.workspaceId === workspaceId && c.userId === userId)
      .toSorted((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .slice(0, limit)
  }

  async startTurn(input: IStartTurnInput) {
    const existing = this.turns.find(
      (t) =>
        t.conversationId === input.conversationId &&
        t.clientMessageId === input.clientMessageId
    )

    if (existing) {
      Object.assign(existing, {
        question: input.question,
        answer: "",
        citations: [],
        status: "answering",
      })

      return existing.id
    }

    const turn = {
      id: `turn-${this.turns.length + 1}`,
      workspaceId: input.workspaceId,
      conversationId: input.conversationId,
      clientMessageId: input.clientMessageId,
      question: input.question,
      answer: "",
      citations: [],
      status: "answering" as const,
      createdAt: new Date(),
    }

    this.turns.push(turn)

    return turn.id
  }

  async finishTurn(
    workspaceId: string,
    turnId: string,
    input: IFinishTurnInput
  ) {
    const turn = this.turns.find(
      (t) => t.workspaceId === workspaceId && t.id === turnId
    )
    if (turn) Object.assign(turn, input)
  }

  async findTurns(workspaceId: string, conversationId: string) {
    return this.turns.filter(
      (t) =>
        t.workspaceId === workspaceId && t.conversationId === conversationId
    )
  }

  async deleteOwned(workspaceId: string, userId: string, id: string) {
    const conversation = await this.findOwned(workspaceId, userId, id)
    if (!conversation) return false

    this.conversations = this.conversations.filter((c) => c.id !== id)
    this.turns = this.turns.filter((t) => t.conversationId !== id)

    return true
  }
}
