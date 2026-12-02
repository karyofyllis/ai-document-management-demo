import { beforeEach, describe, expect, it } from "vitest"
import { toConversationTitle } from "@/domain/ask/entities/conversation.entity"
import {
  FakeConversationRepository,
  makeConversationId,
} from "@/domain/ask/testing/fakes"
import { DeleteConversation } from "@/domain/ask/use-cases/delete-conversation.use-case"
import { GetConversation } from "@/domain/ask/use-cases/get-conversation.use-case"
import { ListConversations } from "@/domain/ask/use-cases/list-conversations.use-case"
import { FakeAgentActionRepository } from "@/domain/agent/testing/fakes"
import { makeAclFixture } from "@/domain/documents/testing/acl-fixture"
import { FakeDocumentRepository } from "@/domain/documents/testing/fakes"
import { makeActor } from "@/domain/workspaces/testing/fakes"

const citation = (n: number, documentId: string) => ({
  n,
  documentId,
  title: `${documentId}.pdf`,
  page: 1,
  ordinal: 0,
})

const BOB_CHAT = makeConversationId("bob-chat")
const ALICE_CHAT = makeConversationId("alice-chat")

describe("conversations", () => {
  let documentRepo: FakeDocumentRepository
  let repo: FakeConversationRepository
  let list: ListConversations
  let get: GetConversation
  let remove: DeleteConversation
  let actionRepo: FakeAgentActionRepository
  let bobTurnId: string

  const addConversation = async (id: string, userId: string) => {
    await repo.create({ id, workspaceId: "ws-1", userId, title: id })
  }

  beforeEach(async () => {
    const fixture = await makeAclFixture()

    documentRepo = fixture.repo
    repo = new FakeConversationRepository()
    list = new ListConversations(fixture.allowedDocuments, repo)
    actionRepo = new FakeAgentActionRepository()
    get = new GetConversation(
      fixture.allowedDocuments,
      repo,
      documentRepo,
      actionRepo
    )
    remove = new DeleteConversation(fixture.allowedDocuments, repo)

    await addConversation(BOB_CHAT, "bob")
    await addConversation(ALICE_CHAT, "alice")

    bobTurnId = await repo.startTurn({
      workspaceId: "ws-1",
      conversationId: BOB_CHAT,
      clientMessageId: "m-1",
      question: "What is the budget?",
    })
    await repo.finishTurn("ws-1", bobTurnId, {
      answer: "Holidays [1], budget [2].",
      citations: [citation(1, "public-doc"), citation(2, "secret-doc")],
      status: "complete",
    })
  })

  it("lists only the user's own conversations", async () => {
    const forBob = await list.execute({
      actor: makeActor("bob"),
      workspaceId: "ws-1",
    })
    const forOwner = await list.execute({
      actor: makeActor("owner"),
      workspaceId: "ws-1",
    })

    expect(forBob.map((c) => c.id)).toEqual([BOB_CHAT])
    expect(forOwner).toEqual([])
  })

  it("returns 404 when listing as a non-member", async () => {
    await expect(
      list.execute({ actor: makeActor("mallory"), workspaceId: "ws-1" })
    ).rejects.toMatchObject({ status: 404 })
  })

  it("keeps citations the reader can still open", async () => {
    await documentRepo.updateSharing("ws-1", "secret-doc", "restricted", [
      { subjectType: "user", subjectId: "bob", access: "read" },
    ])

    const conversation = await get.execute({
      actor: makeActor("bob"),
      workspaceId: "ws-1",
      id: BOB_CHAT,
    })

    expect(conversation.turns[0].citations).toEqual([
      { ...citation(1, "public-doc"), available: true },
      { ...citation(2, "secret-doc"), available: true },
    ])
  })

  it("returns each turn's cards, without those of an earlier attempt", async () => {
    const card = (text: string) =>
      actionRepo.create({
        workspaceId: "ws-1",
        userId: "bob",
        conversationId: BOB_CHAT,
        turnId: bobTurnId,
        kind: "create_folder",
        args: { name: text, parentId: null },
        summary: { text, items: [] },
        expiresAt: new Date(Date.now() + 60_000),
      })

    await card("First attempt")
    await actionRepo.supersedeTurn("ws-1", bobTurnId)
    await card("Second attempt")

    const conversation = await get.execute({
      actor: makeActor("bob"),
      workspaceId: "ws-1",
      id: BOB_CHAT,
    })

    expect(conversation.turns[0].actions.map((a) => a.summary.text)).toEqual([
      "Second attempt",
    ])
  })

  it("hides a citation after access is lost, keeping the answer", async () => {
    const conversation = await get.execute({
      actor: makeActor("bob"),
      workspaceId: "ws-1",
      id: BOB_CHAT,
    })

    expect(conversation.turns[0].answer).toBe("Holidays [1], budget [2].")
    expect(conversation.turns[0].citations).toEqual([
      { ...citation(1, "public-doc"), available: true },
      { n: 2, available: false },
    ])
  })

  it("returns 404 for someone else's conversation, even for the owner", async () => {
    await expect(
      get.execute({
        actor: makeActor("alice"),
        workspaceId: "ws-1",
        id: BOB_CHAT,
      })
    ).rejects.toMatchObject({ status: 404 })
    await expect(
      get.execute({
        actor: makeActor("owner"),
        workspaceId: "ws-1",
        id: BOB_CHAT,
      })
    ).rejects.toMatchObject({ status: 404 })
  })

  it("deletes only the user's own conversation", async () => {
    await expect(
      remove.execute({
        actor: makeActor("alice"),
        workspaceId: "ws-1",
        id: BOB_CHAT,
      })
    ).rejects.toMatchObject({ status: 404 })

    await remove.execute({
      actor: makeActor("bob"),
      workspaceId: "ws-1",
      id: BOB_CHAT,
    })

    expect(repo.conversations.map((c) => c.id)).toEqual([ALICE_CHAT])
    expect(repo.turns).toEqual([])
  })

  it("returns 404 for an id that is not a uuid", async () => {
    await expect(
      get.execute({
        actor: makeActor("bob"),
        workspaceId: "ws-1",
        id: "not-a-uuid",
      })
    ).rejects.toMatchObject({ status: 404 })
  })

  it("cuts long titles to one line of 80 characters", () => {
    const title = toConversationTitle(`Line one\nline two ${"x".repeat(100)}`)

    expect(title).toHaveLength(80)
    expect(title.startsWith("Line one line two")).toBe(true)
    expect(title.endsWith("…")).toBe(true)
  })
})
