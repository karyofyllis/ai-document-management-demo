import { IExtractedText } from "@/domain/documents/ports/text-extractor.gateway"

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
}

const decodeEntities = (text: string) =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] !== "#") return NAMED_ENTITIES[entity.toLowerCase()] ?? match

    const isHex = entity[1].toLowerCase() === "x"
    const code = parseInt(entity.slice(isHex ? 2 : 1), isHex ? 16 : 10)

    return Number.isNaN(code) || code > 0x10ffff
      ? match
      : String.fromCodePoint(code)
  })

const htmlToText = (html: string) =>
  decodeEntities(
    html
      .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|h[1-6]|li|tr|table|section)>/gi, "\n\n")
      .replace(/<\/t[dh]>/gi, " ")
      .replace(/<[^>]+>/g, "")
  )

// Tika's XHTML wraps every PDF page in <div class="page">; other formats have no pages
export const parseTikaHtml = (
  html: string,
  mimeType: string
): IExtractedText => {
  const body = html.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? html
  const parts = body.split(/<div class="page">/i)

  if (parts.length > 1) {
    const pages = parts.slice(1).map((part, index) => ({
      page: index + 1,
      text: htmlToText(part),
    }))

    return { pages, pageCount: pages.length }
  }

  const isImage = mimeType.startsWith("image/")

  return {
    pages: [{ page: isImage ? 1 : null, text: htmlToText(body) }],
    pageCount: isImage ? 1 : null,
  }
}
