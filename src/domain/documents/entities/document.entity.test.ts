import { describe, expect, it } from "vitest"
import {
  ALLOWED_UPLOAD_MIME_TYPES,
  buildDocumentKey,
  isAllowedUploadMimeType,
  sanitizeFilename,
} from "@/domain/documents/entities/document.entity"

describe("isAllowedUploadMimeType", () => {
  it.each(ALLOWED_UPLOAD_MIME_TYPES)("allows %s", (mimeType) => {
    expect(isAllowedUploadMimeType(mimeType)).toBe(true)
  })

  it.each(["text/html", "application/zip", "image/svg+xml", "", "PDF"])(
    "rejects %j",
    (mimeType) => {
      expect(isAllowedUploadMimeType(mimeType)).toBe(false)
    }
  )
})

describe("sanitizeFilename", () => {
  it("keeps an ordinary name as it is", () => {
    expect(sanitizeFilename("Contract 2026.pdf")).toBe("Contract 2026.pdf")
  })

  it("replaces slashes and control characters", () => {
    expect(sanitizeFilename("../etc/passwd")).toBe(".._etc_passwd")
    expect(sanitizeFilename("a\\b\u0000c\u007f.pdf")).toBe("a_b_c_.pdf")
  })

  it("collapses whitespace and trims", () => {
    expect(sanitizeFilename("  my   big  file .pdf ")).toBe("my big file .pdf")
  })

  it("keeps the last 150 characters so the extension survives", () => {
    const name = `${"a".repeat(200)}.pdf`
    const result = sanitizeFilename(name)

    expect(result).toHaveLength(150)
    expect(result.endsWith(".pdf")).toBe(true)
  })

  it("normalizes to NFC", () => {
    expect(sanitizeFilename("café.pdf")).toBe("café.pdf")
  })

  it("falls back to file for an empty name", () => {
    expect(sanitizeFilename("")).toBe("file")
    expect(sanitizeFilename("   ")).toBe("file")
  })
})

describe("buildDocumentKey", () => {
  it("scopes the key by workspace and document", () => {
    expect(buildDocumentKey("ws-1", "doc-1", "a/b.pdf")).toBe(
      "ws/ws-1/docs/doc-1/a_b.pdf"
    )
  })
})
