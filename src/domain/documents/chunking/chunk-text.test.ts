import { describe, expect, it } from "vitest"
import {
  chunkText,
  normalizeText,
} from "@/domain/documents/chunking/chunk-text"
import { FakeTokenizer } from "@/domain/documents/testing/fakes"

const tokenizer = new FakeTokenizer()
const options = { maxTokens: 10, overlapTokens: 4 }

// "w1 w2 w3." style sentences, `size` words each
const sentence = (prefix: string, size: number) =>
  `${Array.from({ length: size }, (_, i) => `${prefix}${i}`).join(" ")}.`

describe("chunkText", () => {
  it("keeps a short text in one chunk", () => {
    const chunks = chunkText([{ page: 1, text: "Hello world." }], tokenizer)

    expect(chunks).toEqual([
      { ordinal: 0, page: 1, content: "Hello world.", tokenCount: 2 },
    ])
  })

  it("packs sentences up to the limit and carries an overlap", () => {
    const text = [sentence("a", 4), sentence("b", 4), sentence("c", 4)].join(
      " "
    )
    const chunks = chunkText([{ page: 1, text }], tokenizer, options)

    expect(chunks.map((c) => c.content)).toEqual([
      `${sentence("a", 4)} ${sentence("b", 4)}`,
      `${sentence("b", 4)} ${sentence("c", 4)}`,
    ])
    expect(chunks.every((c) => c.tokenCount <= options.maxTokens)).toBe(true)
  })

  it("uses the page of the first new sentence", () => {
    const chunks = chunkText(
      [
        { page: 1, text: sentence("a", 8) },
        { page: 2, text: sentence("b", 8) },
      ],
      tokenizer,
      options
    )

    expect(chunks.map((c) => c.page)).toEqual([1, 2])
    expect(chunks.map((c) => c.ordinal)).toEqual([0, 1])
  })

  it("splits a sentence longer than the limit by words", () => {
    const chunks = chunkText(
      [{ page: null, text: sentence("x", 25) }],
      tokenizer,
      options
    )

    expect(chunks.length).toBeGreaterThan(2)
    expect(chunks.every((c) => c.tokenCount <= options.maxTokens)).toBe(true)
    expect(chunks.map((c) => c.content).join(" ")).toContain("x24.")
  })

  it("splits text without spaces by characters", () => {
    // One token per character, like CJK text
    const characterTokenizer = { count: (text: string) => text.trim().length }
    const text = "文".repeat(25)
    const chunks = chunkText([{ page: 1, text }], characterTokenizer, options)

    expect(chunks.length).toBeGreaterThan(1)
    expect(chunks.every((c) => c.tokenCount <= options.maxTokens)).toBe(true)
    expect(chunks.map((c) => c.content).join("")).toContain("文".repeat(10))
  })

  it("splits on Greek sentence marks", () => {
    const text = "Πού είναι; Εδώ είναι· τέλος."
    const chunks = chunkText([{ page: 1, text }], tokenizer, {
      maxTokens: 2,
      overlapTokens: 0,
    })

    expect(chunks.map((c) => c.content)).toEqual([
      "Πού είναι;",
      "Εδώ είναι·",
      "τέλος.",
    ])
  })

  it("returns nothing for empty or whitespace pages", () => {
    expect(chunkText([{ page: 1, text: "  \n\n \u0000 " }], tokenizer)).toEqual(
      []
    )
  })

  it("keeps paragraph breaks inside a chunk", () => {
    const chunks = chunkText(
      [{ page: 1, text: "First.\n\n\nSecond." }],
      tokenizer
    )

    expect(chunks[0].content).toBe("First.\n\nSecond.")
  })
})

describe("normalizeText", () => {
  it("strips null and control characters and collapses spaces", () => {
    expect(normalizeText("a\u0000b\t\tc \r\n d")).toBe("ab c\nd")
  })

  it("folds the micro sign into Greek mu and splits ligatures", () => {
    expect(normalizeText("µήνα ﬁle")).toBe("μήνα file")
  })
})
