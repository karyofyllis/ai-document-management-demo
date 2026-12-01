import { beforeEach, describe, expect, it } from "vitest"
import { NOT_FOUND_ANSWER } from "@/domain/ask/lib/build-prompt"
import {
  FakeChatModel,
  FakeRetriever,
  makeChunk,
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
  let useCase: AskQuestion

  beforeEach(async () => {
    const fixture = await makeAclFixture()

    repo = fixture.repo
    retriever = new FakeRetriever(repo)
    chatModel = new FakeChatModel()
    usageRepo = new FakeLlmUsageRepository()
    useCase = new AskQuestion(
      fixture.allowedDocuments,
      new FakeEmbeddingGateway(),
      retriever,
      chatModel,
      usageRepo
    )

    retriever.chunks = [
      makeChunk("public-doc", 0, "The holiday policy gives 25 days."),
      makeChunk("secret-doc", 0, "The salary budget is 2 million."),
    ]
  })

  it("never gives a member the chunks of a restricted document", async () => {
    const answer = await useCase.execute(
      makeActor("bob"),
      "ws-1",
      "salary budget"
    )

    expect(answer.citations.map((c) => c.documentId)).toEqual(["public-doc"])
    expect(chatModel.calls[0].prompt).not.toContain("salary budget is")
  })

  it("gives the uploader and an admin the restricted document", async () => {
    const forAlice = await useCase.execute(makeActor("alice"), "ws-1", "salary")
    const forAdmin = await useCase.execute(makeActor("admin"), "ws-1", "salary")

    expect(forAlice.citations.map((c) => c.documentId)).toContain("secret-doc")
    expect(forAdmin.citations.map((c) => c.documentId)).toContain("secret-doc")
  })

  it("includes the restricted document once it is shared", async () => {
    await repo.updateSharing("ws-1", "secret-doc", "restricted", [
      { subjectType: "user", subjectId: "bob", access: "read" },
    ])

    const answer = await useCase.execute(makeActor("bob"), "ws-1", "salary")

    expect(answer.citations.map((c) => c.documentId)).toContain("secret-doc")
  })

  it("lets a viewer ask", async () => {
    const answer = await useCase.execute(makeActor("vera"), "ws-1", "holiday")

    expect(await readAll(answer.textStream)).toBe("The answer is 42 [1].")
  })

  it("returns 404 for a non-member and through another workspace", async () => {
    await expect(
      useCase.execute(makeActor("stranger"), "ws-1", "holiday")
    ).rejects.toMatchObject({ status: 404 })
    await expect(
      useCase.execute(makeActor("mallory"), "ws-1", "holiday")
    ).rejects.toMatchObject({ status: 404 })
    expect(retriever.scopes).toHaveLength(0)
  })

  it("rejects an empty question", async () => {
    await expect(
      useCase.execute(makeActor("bob"), "ws-1", "   ")
    ).rejects.toMatchObject({ status: 400 })
  })

  it("answers not found without calling the model when nothing matches", async () => {
    retriever.chunks = []

    const answer = await useCase.execute(makeActor("bob"), "ws-1", "anything")

    expect(answer.citations).toEqual([])
    expect(await readAll(answer.textStream)).toBe(NOT_FOUND_ANSWER)
    expect(chatModel.calls).toHaveLength(0)
  })

  it("numbers citations in the order of the sources in the prompt", async () => {
    const answer = await useCase.execute(makeActor("alice"), "ws-1", "salary")
    const prompt = chatModel.calls[0].prompt

    answer.citations.forEach((c) => {
      expect(prompt).toContain(`<source n="${c.n}" title="${c.title}"`)
    })
    expect(answer.citations.map((c) => c.n)).toEqual([1, 2])
  })

  it("records embed usage, then chat usage once the stream is read", async () => {
    const answer = await useCase.execute(makeActor("bob"), "ws-1", "holiday")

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
    const answer = await useCase.execute(makeActor("bob"), "ws-1", "holiday")

    for await (const part of answer.textStream) {
      expect(part).toBeTruthy()
      break
    }

    expect(usageRepo.rows.map((r) => r.kind)).toEqual(["embed", "chat"])
  })
})
