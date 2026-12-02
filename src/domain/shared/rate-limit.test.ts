import { describe, expect, it } from "vitest"
import { toRetryMessage } from "@/domain/shared/rate-limit"

describe("toRetryMessage", () => {
  it("rounds up to whole seconds, at least one", () => {
    expect(toRetryMessage(0.2)).toBe("Too many requests. Try again in 1 second")
    expect(toRetryMessage(12.1)).toBe(
      "Too many requests. Try again in 13 seconds"
    )
  })

  it("switches to minutes from one minute", () => {
    expect(toRetryMessage(60)).toBe("Too many requests. Try again in 1 minute")
    expect(toRetryMessage(125)).toBe(
      "Too many requests. Try again in 3 minutes"
    )
  })
})
