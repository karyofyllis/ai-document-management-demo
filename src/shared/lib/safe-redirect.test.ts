import { describe, expect, it } from "vitest"
import { toSafeRedirect } from "@/shared/lib/safe-redirect"

describe("toSafeRedirect", () => {
  it("keeps same-origin paths", () => {
    expect(toSafeRedirect("/invite/abc")).toBe("/invite/abc")
  })

  it("keeps the query and hash", () => {
    expect(toSafeRedirect("/w/1/search?q=tax#top")).toBe(
      "/w/1/search?q=tax#top"
    )
  })

  it.each([
    undefined,
    null,
    "",
    "https://evil.test",
    "//evil.test",
    "w/1",
    "/\\evil.test",
    "/\\/evil.test",
    "/\t/evil.test",
    "/\n/evil.test",
  ])("falls back to / for %s", (next) => {
    expect(toSafeRedirect(next)).toBe("/")
  })
})
