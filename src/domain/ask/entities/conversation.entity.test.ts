import { describe, expect, it } from "vitest"
import {
  CONVERSATION_TITLE_MAX_LENGTH,
  isConversationId,
  toConversationTitle,
  toStoredCitations,
} from "@/domain/ask/entities/conversation.entity"
import {
  ICitation,
  IRetrievedChunk,
  toCitation,
} from "@/domain/ask/entities/source.entity"

const citation = (n: number, documentId: string): ICitation => ({
  n,
  documentId,
  title: `${documentId}.pdf`,
  page: n,
  ordinal: 0,
})

describe("toConversationTitle", () => {
  it("keeps a short question on one line", () => {
    expect(toConversationTitle("  How many\n days of   leave? ")).toBe(
      "How many days of leave?"
    )
  })

  it("keeps a question of exactly the max length", () => {
    const question = "a".repeat(CONVERSATION_TITLE_MAX_LENGTH)

    expect(toConversationTitle(question)).toBe(question)
  })

  it("cuts a long question and adds an ellipsis", () => {
    const title = toConversationTitle("a".repeat(200))

    expect(title).toHaveLength(CONVERSATION_TITLE_MAX_LENGTH)
    expect(title.endsWith("…")).toBe(true)
  })

  it("does not leave a space before the ellipsis", () => {
    const question = `${"a".repeat(CONVERSATION_TITLE_MAX_LENGTH - 2)} more words`

    expect(toConversationTitle(question)).toBe(
      `${"a".repeat(CONVERSATION_TITLE_MAX_LENGTH - 2)}…`
    )
  })
})

describe("toStoredCitations", () => {
  it("keeps readable sources and hides the rest", () => {
    const stored = toStoredCitations(
      [citation(1, "doc-a"), citation(2, "doc-b")],
      new Set(["doc-a"])
    )

    expect(stored).toEqual([
      { ...citation(1, "doc-a"), available: true },
      { n: 2, available: false },
    ])
  })

  it("does not leak the title of an unreadable source", () => {
    const [stored] = toStoredCitations([citation(1, "secret")], new Set())

    expect(JSON.stringify(stored)).not.toContain("secret")
  })
})

describe("isConversationId", () => {
  it("accepts a uuid in any case", () => {
    expect(isConversationId("0b8f4a3e-9c1d-4e2f-8a7b-1c2d3e4f5a6b")).toBe(true)
    expect(isConversationId("0B8F4A3E-9C1D-4E2F-8A7B-1C2D3E4F5A6B")).toBe(true)
  })

  it.each(["", "123", "0b8f4a3e9c1d4e2f8a7b1c2d3e4f5a6b", "' or 1=1 --"])(
    "rejects %j",
    (id) => {
      expect(isConversationId(id)).toBe(false)
    }
  )
})

describe("toCitation", () => {
  it("numbers a retrieved chunk without its content", () => {
    const chunk: IRetrievedChunk = {
      chunkId: "chunk-1",
      documentId: "doc-1",
      title: "Handbook.pdf",
      page: 4,
      ordinal: 7,
      content: "Paid leave is 25 days",
    }

    expect(toCitation(chunk, 3)).toEqual({
      n: 3,
      documentId: "doc-1",
      title: "Handbook.pdf",
      page: 4,
      ordinal: 7,
    })
  })
})
