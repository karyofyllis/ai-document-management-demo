import { describe, expect, it } from "vitest"
import { IConversationView } from "@/domain/ask/entities/conversation.entity"
import { NOT_FOUND_ANSWER } from "@/domain/ask/lib/build-prompt"
import { TAgentActionView, TAskMessage, TCitation } from "@/ui/ask/data/types"
import { AskPresenter } from "@/ui/ask/lib/ask.presenter"

const citation = (n: number): TCitation => ({
  n,
  documentId: `doc-${n}`,
  title: `Doc ${n}`,
  page: n,
  label: `Doc ${n} · p. ${n}`,
  available: true,
})

const answer = (
  text: string,
  citations: TCitation[] = [],
  status?: "answering" | "complete" | "stopped" | "failed"
): TAskMessage => ({
  id: "a-1",
  role: "assistant",
  metadata: { status },
  parts: [
    { type: "data-citations", id: "citations", data: citations },
    { type: "text", text },
  ],
})

describe("AskPresenter.toCitation", () => {
  it("adds the page to the label when there is one", () => {
    const source = { n: 1, documentId: "d", title: "Handbook", ordinal: 0 }

    expect(AskPresenter.toCitation({ ...source, page: 4 }).label).toBe(
      "Handbook · p. 4"
    )
    expect(AskPresenter.toCitation({ ...source, page: null }).label).toBe(
      "Handbook"
    )
  })
})

describe("AskPresenter.textOf", () => {
  it("joins the text parts only", () => {
    const message: TAskMessage = {
      id: "a-1",
      role: "assistant",
      parts: [
        { type: "text", text: "Hello " },
        { type: "data-citations", id: "citations", data: [] },
        { type: "text", text: "world" },
      ],
    }

    expect(AskPresenter.textOf(message)).toBe("Hello world")
  })
})

describe("AskPresenter.toSegments", () => {
  it("splits text around citation markers", () => {
    const segments = AskPresenter.toSegments(
      answer("Leave is 25 days [1][2]. Ask HR [3]", [citation(1), citation(2)])
    )

    expect(segments).toEqual([
      { type: "text", text: "Leave is 25 days " },
      { type: "citation", n: 1, citation: citation(1) },
      { type: "citation", n: 2, citation: citation(2) },
      { type: "text", text: ". Ask HR " },
      { type: "citation", n: 3, citation: null },
    ])
  })

  it("returns one text segment without markers", () => {
    expect(AskPresenter.toSegments(answer("No sources"))).toEqual([
      { type: "text", text: "No sources" },
    ])
  })

  it("returns nothing for an empty answer", () => {
    expect(AskPresenter.toSegments(answer(""))).toEqual([])
  })
})

describe("AskPresenter.citedSources", () => {
  it("keeps only the cited sources in source order", () => {
    const message = answer("See [3] and [1] and [1]", [
      citation(1),
      citation(2),
      citation(3),
    ])

    expect(AskPresenter.citedSources(message).map((c) => c.n)).toEqual([1, 3])
  })
})

describe("AskPresenter status helpers", () => {
  it.each([
    ["answering", true, false],
    ["failed", true, false],
    ["stopped", false, true],
    ["complete", false, false],
  ] as const)(
    "%s: interrupted %s, stopped %s",
    (status, interrupted, stopped) => {
      const message = answer("text", [], status)

      expect(AskPresenter.isInterrupted(message)).toBe(interrupted)
      expect(AskPresenter.isStopped(message)).toBe(stopped)
    }
  )

  it("treats a message without metadata as finished", () => {
    const message: TAskMessage = { id: "a", role: "assistant", parts: [] }

    expect(AskPresenter.isInterrupted(message)).toBe(false)
    expect(AskPresenter.isStopped(message)).toBe(false)
  })

  it("recognises the not found answer", () => {
    expect(AskPresenter.isNotFound(answer(` ${NOT_FOUND_ANSWER}\n`))).toBe(true)
    expect(AskPresenter.isNotFound(answer("Leave is 25 days"))).toBe(false)
  })
})

describe("AskPresenter.toErrorMessage", () => {
  it("reads the message from an error body", () => {
    const error = new Error(
      JSON.stringify({ error: { code: "RATE_LIMITED", message: "Slow down" } })
    )

    expect(AskPresenter.toErrorMessage(error)).toBe("Slow down")
  })

  it("shows the wait from a 429 body", () => {
    const error = new Error(
      JSON.stringify({
        error: {
          code: "RATE_LIMITED",
          message: "Too many requests. Try again in 12 seconds",
        },
      })
    )

    expect(AskPresenter.toErrorMessage(error)).toBe(
      "Too many requests. Try again in 12 seconds"
    )
  })

  it("falls back for json without a message", () => {
    expect(AskPresenter.toErrorMessage(new Error("{}"))).toBe(
      "Something went wrong"
    )
  })

  it("uses a plain error message as it is", () => {
    expect(AskPresenter.toErrorMessage(new Error("Network down"))).toBe(
      "Network down"
    )
    expect(AskPresenter.toErrorMessage(new Error(""))).toBe(
      "Something went wrong"
    )
  })
})

describe("AskPresenter.toConversation", () => {
  it("turns each saved turn into a question and an answer", () => {
    const conversation: IConversationView = {
      id: "c-1",
      workspaceId: "ws-1",
      userId: "alice",
      title: "Leave",
      createdAt: new Date(),
      updatedAt: new Date(),
      turns: [
        {
          id: "t-1",
          conversationId: "c-1",
          clientMessageId: "client-1",
          question: "How much leave?",
          answer: "25 days [1] [2]",
          status: "complete",
          createdAt: new Date(),
          citations: [
            {
              n: 1,
              documentId: "doc-1",
              title: "Handbook",
              page: 2,
              ordinal: 0,
              available: true,
            },
            { n: 2, available: false },
          ],
          actions: [
            {
              id: "a-1",
              workspaceId: "ws-1",
              userId: "alice",
              conversationId: "c-1",
              turnId: "t-1",
              kind: "move_items",
              args: {},
              summary: {
                text: "Move 2 items to Archive",
                items: [
                  { type: "document", name: "Handbook" },
                  { type: "folder", name: "Old" },
                ],
              },
              status: "failed",
              result: {
                items: [
                  {
                    type: "document",
                    id: "doc-1",
                    name: "Handbook",
                    ok: true,
                  },
                  {
                    type: "folder",
                    id: "f-1",
                    name: "Old",
                    ok: false,
                    error: "You cannot change this folder",
                  },
                ],
              },
              expiresAt: new Date(1_000),
              resolvedAt: new Date(500),
              supersededAt: null,
              createdAt: new Date(0),
            },
          ],
        },
      ],
    }

    const result = AskPresenter.toConversation(conversation)
    const [question, reply] = result.messages

    expect(result).toMatchObject({ id: "c-1", title: "Leave" })
    expect(question).toEqual({
      id: "client-1",
      role: "user",
      parts: [{ type: "text", text: "How much leave?" }],
    })
    expect(reply).toMatchObject({
      id: "t-1-answer",
      role: "assistant",
      metadata: { status: "complete" },
    })
    expect(AskPresenter.textOf(reply)).toBe("25 days [1] [2]")
    expect(reply.parts.at(-1)).toEqual({
      type: "data-action",
      id: "a-1",
      data: {
        id: "a-1",
        kind: "move_items",
        summary: "Move 2 items to Archive",
        items: [
          { type: "document", name: "Handbook" },
          { type: "folder", name: "Old" },
        ],
        status: "failed",
        expiresAt: 1_000,
        failures: [{ name: "Old", error: "You cannot change this folder" }],
        doneCount: 1,
        isOutcomeUnknown: false,
      },
    })
    expect(AskPresenter.citedSources(reply)).toEqual([
      {
        n: 1,
        documentId: "doc-1",
        title: "Handbook",
        page: 2,
        label: "Handbook · p. 2",
        available: true,
      },
      {
        n: 2,
        documentId: "",
        title: "Source no longer available",
        page: null,
        label: "Source no longer available",
        available: false,
      },
    ])
  })
})

describe("AskPresenter.toConversationItem", () => {
  it("links the conversation", () => {
    const item = AskPresenter.toConversationItem({
      id: "c-1",
      workspaceId: "ws-1",
      userId: "alice",
      title: "Leave",
      createdAt: new Date(),
      updatedAt: new Date(),
    })

    expect(item).toEqual({
      id: "c-1",
      title: "Leave",
      href: "/w/ws-1/ask/c-1",
    })
  })
})

describe("AskPresenter.toActionCardState", () => {
  const action = (overrides: Partial<TAgentActionView>): TAgentActionView => ({
    id: "a-1",
    kind: "create_folder",
    summary: "Create folder “X” in All files",
    items: [],
    status: "pending",
    expiresAt: 10_000,
    failures: [],
    doneCount: 0,
    isOutcomeUnknown: false,
    ...overrides,
  })

  it("lets the user answer only while pending and not expired", () => {
    expect(AskPresenter.toActionCardState(action({}), 5_000)).toEqual({
      label: "Waiting for your approval",
      tone: "waiting",
      canResolve: true,
    })
    expect(AskPresenter.toActionCardState(action({}), 10_000)).toMatchObject({
      tone: "closed",
      canResolve: false,
    })
  })

  it("tells partly done, failed and unknown outcomes apart", () => {
    const state = (overrides: Partial<TAgentActionView>) =>
      AskPresenter.toActionCardState(action(overrides), 0).label

    expect(state({ status: "done" })).toBe("Done")
    expect(state({ status: "failed", doneCount: 2 })).toBe("Partly done")
    expect(state({ status: "failed" })).toBe("Could not be done")
    expect(state({ status: "failed", isOutcomeUnknown: true })).toBe(
      "Outcome unknown, check your files"
    )
    expect(state({ status: "rejected" })).toBe("Rejected")
  })

  it("does not list the unknown outcome as a failed item", () => {
    const view = AskPresenter.toAgentAction({
      id: "a-1",
      workspaceId: "ws-1",
      userId: "alice",
      conversationId: "c-1",
      turnId: "t-1",
      kind: "create_folder",
      args: {},
      summary: { text: "Create folder “X” in All files", items: [] },
      status: "failed",
      result: { items: [], error: "outcome unknown", outcomeUnknown: true },
      expiresAt: new Date(0),
      resolvedAt: new Date(0),
      supersededAt: null,
      createdAt: new Date(0),
    })

    expect(view).toMatchObject({ isOutcomeUnknown: true, failures: [] })
  })
})
