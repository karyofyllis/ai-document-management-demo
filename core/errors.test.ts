import { describe, expect, it } from "vitest"
import { AppError, toHttpResponse } from "@/core/errors"

describe("toHttpResponse", () => {
  it("maps an AppError to its status and code", async () => {
    const res = toHttpResponse(new AppError("NOT_FOUND", 404, "Not found"))

    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({
      error: { code: "NOT_FOUND", message: "Not found" },
    })
  })

  it("adds Retry-After for rate limits", () => {
    const error = new AppError("RATE_LIMITED", 429, "Slow down", {
      retryAfterSeconds: 4.2,
    })

    const res = toHttpResponse(error)

    expect(res.status).toBe(429)
    expect(res.headers.get("Retry-After")).toBe("5")
  })

  it("hides unknown errors behind a generic 500", async () => {
    const res = toHttpResponse(new Error("db password is hunter2"))
    const body = await res.json()

    expect(res.status).toBe(500)
    expect(body.error.code).toBe("INTERNAL")
    expect(JSON.stringify(body)).not.toContain("hunter2")
  })
})
