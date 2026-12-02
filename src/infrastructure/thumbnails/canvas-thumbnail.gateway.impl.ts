import { createRequire } from "node:module"
import path from "node:path"
import { AppError } from "@/domain/shared/app-error"
import { IThumbnailGateway } from "@/domain/documents/ports/thumbnail.gateway"
import { injectable } from "@/domain/shared/di"
import { readImageSize } from "@/infrastructure/thumbnails/image-size"

const THUMBNAIL_WIDTH = 480
const WEBP_QUALITY = 80
// Keeps tall pages (receipts, long scans) from making huge previews
const MAX_HEIGHT = 960
// Decoding needs 4 bytes a pixel: a 25 MB PNG of 30000x30000 would take 3.6 GB
const MAX_SOURCE_PIXELS = 50_000_000

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"]
const SUPPORTED_TYPES = ["application/pdf", ...IMAGE_TYPES]

// Loaded on first use, so the web server never loads the native canvas
const loadCanvas = () => import("@napi-rs/canvas")

const loadPdfjs = () => import("pdfjs-dist/legacy/build/pdf.mjs")

// In Node, pdf.js reads its standard fonts from this folder with fs
const standardFontDataUrl = () => {
  const require = createRequire(import.meta.url)
  const root = path.dirname(require.resolve("pdfjs-dist/package.json"))

  return path.join(root, "standard_fonts") + path.sep
}

// Extreme aspect ratios round to 0, and a 0-pixel canvas throws
const clampHeight = (height: number) =>
  Math.min(Math.max(1, Math.round(height)), MAX_HEIGHT)

@injectable()
export class CanvasThumbnailGateway implements IThumbnailGateway {
  readonly mimeTypes = SUPPORTED_TYPES

  async render(bytes: Uint8Array, mimeType: string) {
    if (mimeType === "application/pdf") return await this.renderPdf(bytes)

    return await this.renderImage(bytes)
  }

  private async renderPdf(bytes: Uint8Array) {
    const [{ createCanvas }, pdfjs] = await Promise.all([
      loadCanvas(),
      loadPdfjs(),
    ])

    // pdf.js takes ownership of the buffer, so pass a copy
    const task = pdfjs.getDocument({
      data: bytes.slice(),
      standardFontDataUrl: standardFontDataUrl(),
    })

    try {
      const document = await task.promise
      const page = await document.getPage(1)
      const base = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({ scale: THUMBNAIL_WIDTH / base.width })
      const height = clampHeight(viewport.height)
      const canvas = createCanvas(THUMBNAIL_WIDTH, height)
      const context = canvas.getContext("2d")

      context.fillStyle = "#ffffff"
      context.fillRect(0, 0, canvas.width, canvas.height)

      await page.render({
        canvas: canvas as unknown as HTMLCanvasElement,
        canvasContext: context as unknown as CanvasRenderingContext2D,
        viewport,
      }).promise

      return new Uint8Array(await canvas.encode("webp", WEBP_QUALITY))
    } finally {
      await task.destroy()
    }
  }

  private async renderImage(bytes: Uint8Array) {
    const size = readImageSize(bytes)
    if (size && size.width * size.height > MAX_SOURCE_PIXELS) {
      throw new AppError(
        "BAD_REQUEST",
        400,
        "The image is too large to preview"
      )
    }

    const { createCanvas, loadImage } = await loadCanvas()

    const image = await loadImage(
      Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    )
    const scale = Math.min(1, THUMBNAIL_WIDTH / image.width)
    const width = Math.max(1, Math.round(image.width * scale))
    const height = clampHeight(image.height * scale)
    const canvas = createCanvas(width, height)
    const context = canvas.getContext("2d")

    context.drawImage(image, 0, 0, width, Math.round(image.height * scale))

    return new Uint8Array(await canvas.encode("webp", WEBP_QUALITY))
  }
}
