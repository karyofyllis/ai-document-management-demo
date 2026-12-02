import { createRequire } from "node:module"
import path from "node:path"
import { IThumbnailGateway } from "@/domain/documents/ports/thumbnail.gateway"
import { injectable } from "@/domain/shared/di"

const THUMBNAIL_WIDTH = 480
const WEBP_QUALITY = 80
// Keeps tall pages (receipts, long scans) from making huge previews
const MAX_HEIGHT = 960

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
      const height = Math.min(Math.round(viewport.height), MAX_HEIGHT)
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
    const { createCanvas, loadImage } = await loadCanvas()

    const image = await loadImage(Buffer.from(bytes))
    const scale = Math.min(1, THUMBNAIL_WIDTH / image.width)
    const width = Math.round(image.width * scale)
    const height = Math.min(Math.round(image.height * scale), MAX_HEIGHT)
    const canvas = createCanvas(width, height)
    const context = canvas.getContext("2d")

    context.drawImage(image, 0, 0, width, Math.round(image.height * scale))

    return new Uint8Array(await canvas.encode("webp", WEBP_QUALITY))
  }
}
