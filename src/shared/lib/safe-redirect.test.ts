import { describe, expect, it } from "vitest"
import { toSafeRedirect } from "@/shared/lib/safe-redirect"

describe("toSafeRedirect", () => {
  it("keeps same-origin paths", () => {
    expect(toSafeRedirect("/invite/abc")).toBe("/invite/abc")
  })

  it.each([undefined, null, "", "https://evil.test", "//evil.test", "w/1"])(
    "falls back to / for %s",
    (next) => {
      expect(toSafeRedirect(next)).toBe("/")
    }
  )
})
