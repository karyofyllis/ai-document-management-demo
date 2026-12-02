import { afterEach, describe, expect, it, vi } from "vitest"
import {
  putToStorage,
  resolveMimeType,
  sha256Hex,
  UPLOAD_ACCEPT,
} from "@/ui/documents/lib/file-upload"

const DOCX =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document"

class FakeXhr {
  static last: FakeXhr
  method = ""
  url = ""
  headers: Record<string, string> = {}
  body: unknown = null
  status = 0
  upload: { onprogress?: (e: Partial<ProgressEvent>) => void } = {}
  onload?: () => void
  onerror?: () => void

  constructor() {
    FakeXhr.last = this
  }

  open(method: string, url: string) {
    this.method = method
    this.url = url
  }

  setRequestHeader(name: string, value: string) {
    this.headers[name] = value
  }

  send(body: unknown) {
    this.body = body
  }
}

describe("resolveMimeType", () => {
  it("uses an allowed browser type", () => {
    const file = new File(["x"], "scan", { type: "image/png" })

    expect(resolveMimeType(file)).toBe("image/png")
  })

  it("falls back to the extension when the type is empty", () => {
    expect(resolveMimeType(new File(["x"], "Offer.DOCX"))).toBe(DOCX)
    expect(resolveMimeType(new File(["x"], "photo.jpg"))).toBe("image/jpeg")
    expect(resolveMimeType(new File(["x"], "scan.tif"))).toBe("image/tiff")
  })

  it("rejects unsupported files", () => {
    expect(resolveMimeType(new File(["x"], "notes.txt"))).toBeNull()
    expect(resolveMimeType(new File(["x"], "README"))).toBeNull()
    expect(
      resolveMimeType(new File(["x"], "page.html", { type: "text/html" }))
    ).toBeNull()
  })
})

describe("UPLOAD_ACCEPT", () => {
  it("lists mime types and extensions", () => {
    const accepted = UPLOAD_ACCEPT.split(",")

    expect(accepted).toContain("application/pdf")
    expect(accepted).toContain(".docx")
    expect(accepted).toContain(".jpeg")
  })
})

describe("sha256Hex", () => {
  it("hashes the file contents", async () => {
    expect(await sha256Hex(new File(["abc"], "a.txt"))).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    )
  })
})

describe("putToStorage", () => {
  const upload = {
    url: "https://storage.example.com/put",
    headers: { "Content-Type": "application/pdf", "x-amz-checksum": "abc" },
    expiresAt: "2026-01-01T00:00:00Z",
  }

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("puts the file with the signed headers and reports progress", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeXhr)

    const file = new File(["%PDF"], "a.pdf")
    const onProgress = vi.fn()
    const done = putToStorage(file, upload, onProgress)
    const xhr = FakeXhr.last

    xhr.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 4 })
    xhr.upload.onprogress?.({ lengthComputable: false, loaded: 2, total: 0 })
    xhr.status = 200
    xhr.onload?.()

    await expect(done).resolves.toBeUndefined()
    expect(xhr).toMatchObject({
      method: "PUT",
      url: upload.url,
      headers: upload.headers,
      body: file,
    })
    expect(onProgress.mock.calls).toEqual([[0.25]])
  })

  it("rejects when storage refuses the upload", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeXhr)

    const done = putToStorage(new File(["x"], "a.pdf"), upload, vi.fn())

    FakeXhr.last.status = 403
    FakeXhr.last.onload?.()

    await expect(done).rejects.toThrow("The upload was rejected by storage")
  })

  it("rejects on a network error", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeXhr)

    const done = putToStorage(new File(["x"], "a.pdf"), upload, vi.fn())

    FakeXhr.last.onerror?.()

    await expect(done).rejects.toThrow("The upload failed. Try again")
  })
})
