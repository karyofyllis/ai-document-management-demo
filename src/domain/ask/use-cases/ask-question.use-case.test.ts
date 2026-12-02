import { beforeEach, describe, expect, it } from "vitest"
import { NOT_FOUND_ANSWER } from "@/domain/ask/lib/build-prompt"
import {
  FakeChatModel,
  FakeConversationRepository,
  FakeRetriever,
  makeChunk,
  makeConversationId,
} from "@/domain/ask/testing/fakes"
import { AskQuestion } from "@/domain/ask/use-cases/ask-question.use-case"
import { makeAclFixture } from "@/domain/documents/testing/acl-fixture"
import {
  FakeDocumentRepository,
  FakeEmbeddingGateway,
  FakeLlmUsageRepository,
} from "@/domain/documents/testing/fakes"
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
    useCase = new AskQuestion(
      fixture.allowedDocuments,
      embeddings,
      retriever,
      chatModel,
      usageRepo,
      conversationRepo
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
