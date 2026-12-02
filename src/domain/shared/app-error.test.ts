import { describe, expect, it } from "vitest"
import { AppError } from "@/domain/shared/app-error"

describe("AppError", () => {
  it("carries the code, status and message", () => {
    const error = new AppError("CONFLICT", 409, "Already exists")

    expect(error).toBeInstanceOf(Error)
    expect(error).toMatchObject({
      name: "AppError",
      code: "CONFLICT",
      status: 409,
      message: "Already exists",
      retryAfterSeconds: undefined,
    })
  })

  it("keeps the retry delay and the cause", () => {
    const cause = new Error("redis down")
    const error = new AppError("RATE_LIMITED", 429, "Slow down", {
      retryAfterSeconds: 30,
      cause,
    })

    expect(error.retryAfterSeconds).toBe(30)
    expect(error.cause).toBe(cause)
  })
})
