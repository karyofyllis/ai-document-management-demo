import { describe, expect, it } from "vitest"
import { fuseRankings } from "@/domain/ask/lib/reciprocal-rank-fusion"
import { makeChunk } from "@/domain/ask/testing/fakes"

const a = makeChunk("doc", 0, "a")
const b = makeChunk("doc", 1, "b")
const c = makeChunk("doc", 2, "c")
const d = makeChunk("doc", 3, "d")

describe("fuseRankings", () => {
  it("ranks a chunk found by both searches above single hits", () => {
    const fused = fuseRankings([
      [a, b],
      [c, b],
    ])

    expect(fused[0]).toBe(b)
    expect(fused).toHaveLength(3)
  })

  it("keeps each chunk once", () => {
    const fused = fuseRankings([[a], [a]])

    expect(fused).toEqual([a])
  })

  it("breaks ties by list order and respects the limit", () => {
    const fused = fuseRankings(
      [
        [a, b],
        [c, d],
      ],
      { limit: 3 }
    )

    expect(fused).toEqual([a, c, b])
  })

  it("returns nothing for empty lists", () => {
    expect(fuseRankings([[], []])).toEqual([])
  })
})
