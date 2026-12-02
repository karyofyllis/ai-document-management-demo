import { describe, expect, it } from "vitest"
import { containsPattern } from "@/infrastructure/documents/like-pattern"

describe("containsPattern", () => {
  it("wraps the text for a contains match", () => {
    expect(containsPattern("report")).toBe("%report%")
  })

  it("escapes LIKE wildcards and the escape character", () => {
    expect(containsPattern("50%_off\\x")).toBe("%50\\%\\_off\\\\x%")
  })

  it("keeps Greek and other text as is", () => {
    expect(containsPattern("σύμβαση")).toBe("%σύμβαση%")
  })
})
