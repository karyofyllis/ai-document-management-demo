import { beforeEach, describe, expect, it, vi } from "vitest"
import { z } from "zod"
import { AppError } from "@/core/errors"
import { handleRouteError, parseBody } from "@/core/http"
import { logger } from "@/core/logger"

vi.mock("@/core/logger", () => ({ logger: { error: vi.fn() } }))

const jsonRequest = (body: string) =>
  new Request("http://localhost/api", { method: "POST", body })

const schema = z.object({ name: z.string().min(1, "Name is required") })

describe("parseBody", () => {
  it("returns the parsed body", async () => {
    const body = await parseBody(jsonRequest('{"name":"HR"}'), schema)

    expect(body).toEqual({ name: "HR" })
  })

  it("rejects an invalid body with the first issue's message", async () => {
    await expect(
      parseBody(jsonRequest('{"name":""}'), schema)
    ).rejects.toMatchObject({ status: 400, message: "Name is required" })
  })

  it("rejects malformed json with 400", async () => {
    await expect(
      parseBody(jsonRequest("{not json"), schema)
    ).rejects.toMatchObject({ status: 400, code: "BAD_REQUEST" })
  })
})

describe("handleRouteError", () => {
  beforeEach(() => {
    vi.mocked(logger.error).mockClear()
  })

  it("maps an AppError without logging it", async () => {
    const res = handleRouteError(new AppError("FORBIDDEN", 403, "No"))

    expect(res.status).toBe(403)
    expect(logger.error).not.toHaveBeenCalled()
  })

  it("logs an unexpected error and returns 500", () => {
    const error = new Error("boom")
    const res = handleRouteError(error)

    expect(res.status).toBe(500)
    expect(logger.error).toHaveBeenCalledWith({ err: error }, "route error")
  })
})
