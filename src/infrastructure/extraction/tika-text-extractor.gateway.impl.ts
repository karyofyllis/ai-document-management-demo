import { AppError } from "@/domain/shared/app-error"
import { ITextExtractorGateway } from "@/domain/documents/ports/text-extractor.gateway"
import { parseTikaHtml } from "@/infrastructure/extraction/tika-html"
import { inject, injectable } from "@/domain/shared/di"
import { INFRA_TOKENS } from "@/infrastructure/tokens"

export interface ITikaConfig {
  url: string
  timeoutMs: number
}

@injectable()
export class TikaTextExtractorGateway implements ITextExtractorGateway {
  constructor(
    @inject(INFRA_TOKENS.TikaConfig) private readonly config: ITikaConfig
  ) {}

  async extract(bytes: Uint8Array, mimeType: string) {
    let response: Response

    try {
      // /tika/html keeps the per-page <div class="page"> markers. OCR languages and the
      // PDF OCR strategy come from docker/tika/tika-config.json (Tika 4 ignores X-Tika-* headers)
      response = await fetch(`${this.config.url}/tika/html`, {
        method: "PUT",
        body: Buffer.from(bytes),
        headers: {
          "Content-Type": mimeType,
        },
        signal: AbortSignal.timeout(this.config.timeoutMs),
      })
    } catch (error) {
      if (error instanceof DOMException && error.name === "TimeoutError") {
        throw new AppError("INTERNAL", 504, "Text extraction timed out", {
          cause: error,
        })
      }
      throw error
    }

    if (!response.ok) {
      // Release the connection instead of holding it until GC
      await response.body?.cancel()
      throw new AppError(
        "INTERNAL",
        502,
        `Text extraction failed (HTTP ${response.status})`
      )
    }

    return parseTikaHtml(await response.text(), mimeType)
  }
}
