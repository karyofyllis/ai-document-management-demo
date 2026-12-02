import { IChunkDraft } from "@/domain/documents/entities/chunk.entity"
import { IExtractedPage } from "@/domain/documents/ports/text-extractor.gateway"
import { ITokenizer } from "@/domain/documents/ports/tokenizer.gateway"

export interface IChunkTextOptions {
  maxTokens: number
  overlapTokens: number
}

export const DEFAULT_CHUNK_OPTIONS: IChunkTextOptions = {
  maxTokens: 800,
  overlapTokens: 100,
}

interface ISegment {
  text: string
  page: number | null
  tokens: number
  startsParagraph: boolean
}

// Sentence ends, including the Greek question mark and ano teleia
const SENTENCE_BREAK = /(?<=[.!?;;··])\s+/

// NFKC folds ligatures and the micro sign Tesseract emits for Greek mu.
// Postgres text rejects \u0000; PDFs also carry other control chars.
export const normalizeText = (text: string) =>
  text
    .normalize("NFKC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()

// No spaces to split on (Chinese, Japanese, OCR runs, base64): cut by characters
const splitByCharacters = (
  word: string,
  maxTokens: number,
  tokenizer: ITokenizer
) => {
  const characters = Array.from(word)
  const tokensPerCharacter = tokenizer.count(word) / characters.length
  const pieces: string[] = []
  let start = 0

  while (start < characters.length) {
    let size = Math.max(1, Math.floor(maxTokens / tokensPerCharacter))
    let piece = characters.slice(start, start + size).join("")

    while (size > 1 && tokenizer.count(piece) > maxTokens) {
      size = Math.max(1, Math.floor(size * 0.9))
      piece = characters.slice(start, start + size).join("")
    }

    pieces.push(piece)
    start += size
  }

  return pieces
}

const splitByWords = (
  text: string,
  maxTokens: number,
  tokenizer: ITokenizer
) => {
  const pieces: string[] = []
  let current: string[] = []
  let currentTokens = 0

  const flush = () => {
    if (current.length > 0) pieces.push(current.join(" "))
    current = []
    currentTokens = 0
  }

  for (const word of text.split(" ")) {
    const wordTokens = tokenizer.count(` ${word}`)

    if (wordTokens > maxTokens) {
      flush()
      pieces.push(...splitByCharacters(word, maxTokens, tokenizer))
      continue
    }

    if (currentTokens + wordTokens > maxTokens) flush()

    current.push(word)
    currentTokens += wordTokens
  }

  flush()

  return pieces
}

const toSegments = (
  pages: IExtractedPage[],
  tokenizer: ITokenizer,
  maxTokens: number
) => {
  const segments: ISegment[] = []

  for (const { page, text } of pages) {
    const paragraphs = normalizeText(text)
      .split("\n\n")
      .map((p) => p.replace(/\n/g, " ").trim())
      .filter(Boolean)

    for (const paragraph of paragraphs) {
      const sentences = paragraph.split(SENTENCE_BREAK).filter(Boolean)

      sentences.forEach((sentence, index) => {
        const tokens = tokenizer.count(sentence)
        const pieces =
          tokens > maxTokens
            ? splitByWords(sentence, maxTokens, tokenizer)
            : [sentence]

        pieces.forEach((piece, pieceIndex) => {
          segments.push({
            text: piece,
            page,
            tokens: pieces.length === 1 ? tokens : tokenizer.count(piece),
            startsParagraph: index === 0 && pieceIndex === 0,
          })
        })
      })
    }
  }

  return segments
}

const joinSegments = (segments: ISegment[]) =>
  segments
    .map((s, index) =>
      index === 0 ? s.text : `${s.startsParagraph ? "\n\n" : " "}${s.text}`
    )
    .join("")

export const chunkText = (
  pages: IExtractedPage[],
  tokenizer: ITokenizer,
  options: IChunkTextOptions = DEFAULT_CHUNK_OPTIONS
): IChunkDraft[] => {
  const { maxTokens, overlapTokens } = options
  const segments = toSegments(pages, tokenizer, maxTokens)
  const chunks: IChunkDraft[] = []

  let current: ISegment[] = []
  let currentTokens = 0
  // The page of the first segment not carried over as overlap
  let page: number | null = null
  let hasNewContent = false

  const emit = () => {
    const content = joinSegments(current)

    chunks.push({
      ordinal: chunks.length,
      page,
      content,
      tokenCount: tokenizer.count(content),
    })
  }

  const takeOverlap = () => {
    const overlap: ISegment[] = []
    let tokens = 0

    for (let i = current.length - 1; i >= 0; i--) {
      if (tokens + current[i].tokens > overlapTokens) break
      overlap.unshift(current[i])
      tokens += current[i].tokens
    }

    return { overlap, tokens }
  }

  for (const segment of segments) {
    if (hasNewContent && currentTokens + segment.tokens > maxTokens) {
      emit()

      const { overlap, tokens } = takeOverlap()
      const fits = tokens + segment.tokens <= maxTokens

      current = fits ? overlap : []
      currentTokens = fits ? tokens : 0
      hasNewContent = false
    }

    if (!hasNewContent) page = segment.page

    current.push(segment)
    currentTokens += segment.tokens
    hasNewContent = true
  }

  if (hasNewContent) emit()

  return chunks
}
