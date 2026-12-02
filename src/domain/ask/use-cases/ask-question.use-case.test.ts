import { beforeEach, describe, expect, it } from "vitest"
import { NOT_FOUND_ANSWER } from "@/domain/ask/lib/build-prompt"
import {
  FakeChatModel,
  FakeConversationRepository,
  FakeRetriever,
  makeChunk,
  makeConversationId,
} from "@/domain/ask/testing/fakes"
import { FakeAgentActionRepository } from "@/domain/agent/testing/fakes"
import { SearchSources } from "@/domain/ask/lib/search-sources"
import { AskQuestion } from "@/domain/ask/use-cases/ask-question.use-case"
import { makeAclFixture } from "@/domain/documents/testing/acl-fixture"
import {
  FakeDocumentRepository,
  FakeEmbeddingGateway,
  FakeLlmUsageRepository,
  FakeTokenizer,
} from "@/domain/documents/testing/fakes"
import { AppError } from "@/domain/shared/app-error"
import { FakeLogger, FakeRateLimiter } from "@/domain/shared/testing/fakes"
import { makeActor } from "@/domain/workspaces/testing/fakes"

const readAll = async (stream: AsyncIterable<string>) => {
  let text = ""
  for await (const part of stream) text += part

  return text
}

describe("AskQuestion", () => {
  let repo: FakeDocumentRepository
  let retriever: FakeRetriever
  let chatModel: FakeChatModel
  let usageRepo: FakeLlmUsageRepository
  let conversationRepo: FakeConversationRepository
  let embeddings: FakeEmbeddingGateway
  let rateLimiter: FakeRateLimiter
  let actionRepo: FakeAgentActionRepository
  let logger: FakeLogger
  let useCase: AskQuestion

  // Each user gets their own chat unless a test says otherwise
  const ask = (
    userId: string,
    question: string,
    conversationId = makeConversationId(`chat-${userId}`),
    messageId = "m-1"
  ) =>
    useCase.execute({
      actor: makeActor(userId),
      workspaceId: "ws-1",
      input: {
        conversationId,
        messageId,
        question,
      },
    })

  beforeEach(async () => {
    const fixture = await makeAclFixture()

    repo = fixture.repo
    retriever = new FakeRetriever(repo)
    chatModel = new FakeChatModel()
    usageRepo = new FakeLlmUsageRepository()
    conversationRepo = new FakeConversationRepository()
    embeddings = new FakeEmbeddingGateway()
    rateLimiter = new FakeRateLimiter()
    actionRepo = new FakeAgentActionRepository()
    logger = new FakeLogger()
    useCase = new AskQuestion(
      fixture.allowedDocuments,
      new SearchSources(embeddings, retriever, usageRepo, logger),
      chatModel,
      usageRepo,
      conversationRepo,
      actionRepo,
      new FakeTokenizer(),
      rateLimiter,
      { capacity: 40_000, refillPerSec: 50 },
      800,
      logger
    )

    retriever.chunks = [
      makeChunk("public-doc", 0, "The holiday policy gives 25 days."),
      makeChunk("secret-doc", 0, "The salary budget is 2 million."),
    ]
  })

  it("never gives a member the chunks of a restricted document", async () => {
    const answer = await ask("bob", "salary budget")

    expect(answer.citations.map((c) => c.documentId)).toEqual(["public-doc"])
    expect(chatModel.calls[0].prompt).not.toContain("salary budget is")
  })

  it("gives the uploader and an admin the restricted document", async () => {
    const forAlice = await ask("alice", "salary")
    const forAdmin = await ask("admin", "salary")

    expect(forAlice.citations.map((c) => c.documentId)).toContain("secret-doc")
    expect(forAdmin.citations.map((c) => c.documentId)).toContain("secret-doc")
  })

  it("includes the restricted document once it is shared", async () => {
    await repo.updateSharing("ws-1", "secret-doc", "restricted", [
      { subjectType: "user", subjectId: "bob", access: "read" },
    ])

    const answer = await ask("bob", "salary")

    expect(answer.citations.map((c) => c.documentId)).toContain("secret-doc")
  })

  it("lets a viewer ask", async () => {
    const answer = await ask("vera", "holiday")

    expect(await readAll(answer.textStream)).toBe("The answer is 42 [1].")
  })

  it("returns 404 for a non-member and through another workspace", async () => {
    await expect(ask("stranger", "holiday")).rejects.toMatchObject({
      status: 404,
    })
    await expect(ask("mallory", "holiday")).rejects.toMatchObject({
      status: 404,
    })
    expect(retriever.scopes).toHaveLength(0)
  })

  it("rejects an empty question", async () => {
    await expect(ask("bob", "   ")).rejects.toMatchObject({ status: 400 })
  })

  it("answers not found without calling the model when nothing matches", async () => {
    retriever.chunks = []

    const answer = await ask("bob", "anything")

    expect(answer.citations).toEqual([])
    expect(await readAll(answer.textStream)).toBe(NOT_FOUND_ANSWER)
    expect(chatModel.calls).toHaveLength(0)
  })

  it("numbers citations in the order of the sources in the prompt", async () => {
    const answer = await ask("alice", "salary")
    const prompt = chatModel.calls[0].prompt

    answer.citations.forEach((c) => {
      expect(prompt).toContain(`<source n="${c.n}" title="${c.title}"`)
    })
    expect(answer.citations.map((c) => c.n)).toEqual([1, 2])
  })

  it("records embed usage, then chat usage once the stream is read", async () => {
    const answer = await ask("bob", "holiday")

    expect(usageRepo.rows.map((r) => r.kind)).toEqual(["embed"])

    await readAll(answer.textStream)

    expect(usageRepo.rows.map((r) => r.kind)).toEqual(["embed", "chat"])
    expect(usageRepo.rows[1]).toMatchObject({
      workspaceId: "ws-1",
      userId: "bob",
      outputTokens: 20,
    })
  })

  it("records chat usage when the reader stops early", async () => {
    const answer = await ask("bob", "holiday")

    for await (const part of answer.textStream) {
      expect(part).toBeTruthy()
      break
    }

    expect(usageRepo.rows.map((r) => r.kind)).toEqual(["embed", "chat"])
  })

  describe("rate limit", () => {
    const key = "rate:ask:bob"

    it("reserves for every agent step, then keeps only what was used", async () => {
      const answer = await ask("bob", "holiday policy")

      expect(rateLimiter.takes[0]).toMatchObject({ key })
      // (prompt words + 800 output) x 6 steps, more than the first estimate
      expect(rateLimiter.takes[0].cost).toBeGreaterThanOrEqual(800 * 6)
      expect(rateLimiter.adjustments[0].cost).toBeGreaterThan(0)

      await readAll(answer.textStream)

      // The fake model used 100 input + 20 output tokens
      expect(rateLimiter.balance(key)).toBe(120)
    })

    it("gives the whole reservation back when no model is called", async () => {
      retriever.chunks = []

      const answer = await ask("bob", "anything")
      await readAll(answer.textStream)

      expect(rateLimiter.balance(key)).toBe(0)
    })

    it("returns 429 before saving a turn or paying for embeddings", async () => {
      rateLimiter.retryAfterSeconds = 12

      const result = ask("bob", "holiday policy")

      await expect(result).rejects.toMatchObject({
        code: "RATE_LIMITED",
        status: 429,
        retryAfterSeconds: 12,
        message: "Too many requests. Try again in 12 seconds",
      })
      await expect(result).rejects.toBeInstanceOf(AppError)
      expect(conversationRepo.turns).toHaveLength(0)
      expect(embeddings.calls).toBe(0)
    })

    it("gives the reservation back when the conversation is not the user's", async () => {
      const conversationId = makeConversationId("alice-chat")
      await readAll(
        (await ask("alice", "holiday policy", conversationId)).textStream
      )

      await expect(ask("bob", "holiday", conversationId)).rejects.toMatchObject(
        {
          status: 404,
        }
      )
      expect(rateLimiter.balance(key)).toBe(0)
    })
  })

  describe("conversation history", () => {
    it("creates the conversation with the question as its title", async () => {
      const answer = await ask("bob", "  How many   holiday days?  ")
      await readAll(answer.textStream)

      expect(conversationRepo.conversations).toMatchObject([
        {
          id: makeConversationId("chat-bob"),
          workspaceId: "ws-1",
          userId: "bob",
          title: "How many holiday days?",
        },
      ])
      expect(conversationRepo.turns).toMatchObject([
        {
          question: "How many   holiday days?",
          answer: "The answer is 42 [1].",
          status: "complete",
          citations: [{ n: 1, documentId: "public-doc" }],
        },
      ])
    })

    it("expires and hides the earlier attempt's cards when the question is retried", async () => {
      const conversationId = makeConversationId("chat-bob")
      await readAll(
        (await ask("bob", "holiday policy", conversationId)).textStream
      )
      const [turn] = conversationRepo.turns
      const stale = await actionRepo.create({
        workspaceId: "ws-1",
        userId: "bob",
        conversationId,
        turnId: turn.id,
        kind: "create_folder",
        args: { name: "X", parentId: null },
        summary: { text: "Create folder “X” in All files", items: [] },
        expiresAt: new Date(Date.now() + 60_000),
      })

      await readAll(
        (await ask("bob", "holiday policy", conversationId)).textStream
      )

      expect(actionRepo.actions.find((a) => a.id === stale.id)?.status).toBe(
        "expired"
      )
      expect(
        await actionRepo.listForConversation("ws-1", conversationId)
      ).toEqual([])
    })

    it("returns 404 for another user's conversation and saves nothing", async () => {
      await readAll(
        (await ask("alice", "salary", makeConversationId("chat-1"))).textStream
      )

      await expect(
        ask("bob", "holiday", makeConversationId("chat-1"))
      ).rejects.toMatchObject({
        status: 404,
      })
      expect(conversationRepo.turns).toHaveLength(1)
      expect(retriever.scopes).toHaveLength(2)
    })

    it("returns 404 when the id belongs to a conversation in another workspace", async () => {
      await conversationRepo.create({
        id: makeConversationId("chat-x"),
        workspaceId: "ws-2",
        userId: "bob",
        title: "Elsewhere",
      })

      await expect(
        ask("bob", "holiday", makeConversationId("chat-x"))
      ).rejects.toMatchObject({
        status: 404,
      })
    })

    it("keeps one turn when the same message is asked again", async () => {
      await readAll((await ask("bob", "holiday")).textStream)
      await readAll((await ask("bob", "holiday")).textStream)
      await readAll(
        (await ask("bob", "holiday", makeConversationId("chat-bob"), "m-2"))
          .textStream
      )

      expect(conversationRepo.conversations).toHaveLength(1)
      expect(conversationRepo.turns.map((t) => t.clientMessageId)).toEqual([
        "m-1",
        "m-2",
      ])
    })

    it("saves the partial answer as stopped when the request is aborted", async () => {
      const controller = new AbortController()
      const answer = await useCase.execute({
        actor: makeActor("bob"),
        workspaceId: "ws-1",
        input: {
          conversationId: makeConversationId("chat-bob"),
          messageId: "m-1",
          question: "holiday",
        },
        abortSignal: controller.signal,
      })

      for await (const part of answer.textStream) {
        expect(part).toBe("The answer ")
        controller.abort()
        break
      }

      expect(conversationRepo.turns[0]).toMatchObject({
        answer: "The answer ",
        status: "stopped",
      })
    })

    it("saves a failed turn when the model stream errors", async () => {
      chatModel.failAfterFirstPart = true

      const answer = await ask("bob", "holiday")

      await expect(readAll(answer.textStream)).rejects.toThrow("model down")
      expect(conversationRepo.turns[0]).toMatchObject({
        answer: "The answer ",
        status: "failed",
      })
    })

    it("saves a failed turn when the search fails before streaming", async () => {
      embeddings.error = new Error("embedding service down")

      await expect(ask("bob", "holiday")).rejects.toThrow("service down")
      expect(conversationRepo.turns[0]).toMatchObject({
        answer: "",
        status: "failed",
      })
    })

    it("does not call the model when stopped while searching", async () => {
      const controller = new AbortController()
      controller.abort()

      const attempt = useCase.execute({
        actor: makeActor("bob"),
        workspaceId: "ws-1",
        input: {
          conversationId: makeConversationId("chat-bob"),
          messageId: "m-1",
          question: "holiday",
        },
        abortSignal: controller.signal,
      })

      await expect(attempt).rejects.toThrow()
      expect(chatModel.calls).toHaveLength(0)
      expect(conversationRepo.turns[0]).toMatchObject({ status: "stopped" })
    })

    it("saves the not found answer", async () => {
      retriever.chunks = []

      await readAll((await ask("bob", "anything")).textStream)

      expect(conversationRepo.turns[0]).toMatchObject({
        answer: NOT_FOUND_ANSWER,
        citations: [],
        status: "complete",
      })
    })
  })
})
