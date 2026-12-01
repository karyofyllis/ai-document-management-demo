import { describe, expect, it } from "vitest"
import { parseTikaHtml } from "@/infrastructure/extraction/tika-html"

describe("parseTikaHtml", () => {
  it("splits a PDF into pages, OCR text included", () => {
    const html = `<html><head><title>x</title></head><body>
      <div class="page"><p>Page one &amp; more</p></div>
      <div class="page"><p></p><div class="ocr">Σελίδα δύο</div></div>
    </body></html>`

    const result = parseTikaHtml(html, "application/pdf")

    expect(result.pageCount).toBe(2)
    expect(result.pages.map((p) => p.page)).toEqual([1, 2])
    expect(result.pages[0].text).toContain("Page one & more")
    expect(result.pages[1].text).toContain("Σελίδα δύο")
  })

  it("returns one page without a number for DOCX", () => {
    const result = parseTikaHtml(
      "<html><body><p>Hello&#x21;</p><p>Line&#160;two</p></body></html>",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    )

    expect(result.pageCount).toBeNull()
    expect(result.pages).toHaveLength(1)
    expect(result.pages[0].page).toBeNull()
    expect(result.pages[0].text).toContain("Hello!")
    expect(result.pages[0].text).toContain("Line two")
  })

  it("treats an image as page 1", () => {
    const result = parseTikaHtml(
      '<html><body><div class="ocr">Scanned</div></body></html>',
      "image/png"
    )

    expect(result).toEqual({
      pages: [{ page: 1, text: "Scanned\n\n" }],
      pageCount: 1,
    })
  })
})
