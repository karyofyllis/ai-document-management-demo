import { afterEach, describe, expect, it, vi } from "vitest"
import { ApiError, apiRequest } from "@/shared/lib/api-client"

const mockFetch = (res: Response) => {
  const fetchMock = vi.fn().mockResolvedValue(res)

  vi.stubGlobal("fetch", fetchMock)

  return fetchMock
}

describe("apiRequest", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("returns the json body on success", async () => {
    mockFetch(Response.json({ id: "ws-1" }))

    expect(await apiRequest("/api/workspaces")).toEqual({ id: "ws-1" })
  })

  it("sends json headers and keeps the caller's headers", async () => {
    const fetchMock = mockFetch(Response.json({}))

    await apiRequest("/api/workspaces", {
      method: "POST",
      headers: { "X-Trace": "1" },
    })

    expect(fetchMock).toHaveBeenCalledWith("/api/workspaces", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Trace": "1" },
    })
  })

  it("throws the server's error message and status", async () => {
    mockFetch(
      Response.json(
        { error: { code: "FORBIDDEN", message: "Not allowed" } },
        { status: 403 }
      )
    )

    const error = await apiRequest("/api/x").catch((e) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 403, message: "Not allowed" })
  })

  it("falls back to a generic message when the error body is not json", async () => {
    mockFetch(new Response("Bad gateway", { status: 502 }))

    await expect(apiRequest("/api/x")).rejects.toMatchObject({
      status: 502,
      message: "Something went wrong",
    })
  })

  it("returns null for an empty success body", async () => {
    mockFetch(new Response(null, { status: 204 }))

    expect(await apiRequest("/api/x")).toBeNull()
  })
})
