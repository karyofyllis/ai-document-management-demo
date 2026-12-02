import { AppError } from "@/domain/shared/app-error"
import { chunkText } from "@/domain/documents/chunking/chunk-text"
import {
  EmbeddingFailedError,
  IEmbeddingGateway,
  IEmbeddingUsage,
} from "@/domain/documents/ports/embedding.gateway"
import { ILlmUsageRepository } from "@/domain/documents/ports/llm-usage.repository"
import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { IStorageGateway } from "@/domain/documents/ports/storage.gateway"
import { ITextExtractorGateway } from "@/domain/documents/ports/text-extractor.gateway"
import { ITokenizer } from "@/domain/documents/ports/tokenizer.gateway"
import {
  GenerateThumbnail,
  TGenerateThumbnailOutcome,
} from "@/domain/documents/use-cases/generate-thumbnail.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

export interface IProcessDocumentCommand {
  documentId: string
  workspaceId: string
  isFinalAttempt: boolean
  // Thumbnails are best effort: the caller only hears how it went
  onThumbnail?: (result: TThumbnailResult) => void
}

export type TThumbnailResult =
  { outcome: TGenerateThumbnailOutcome } | { outcome: "failed"; error: unknown }

export type TProcessDocumentOutcome = "ready" | "skipped" | "failed"

export const NO_TEXT_ERROR = "No text could be extracted from this file"

// Only AppError messages are written for users; anything else stays in the logs
const toUserMessage = (error: unknown) =>
  error instanceof AppError ? error.message : "Processing failed"

@injectable()
export class ProcessDocument {
  constructor(
    @inject(TOKENS.DocumentRepository)
    private readonly repo: IDocumentRepository,
    @inject(TOKENS.StorageGateway) private readonly storage: IStorageGateway,
    @inject(TOKENS.TextExtractorGateway)
    private readonly extractor: ITextExtractorGateway,
    @inject(TOKENS.Tokenizer) private readonly tokenizer: ITokenizer,
    @inject(TOKENS.EmbeddingGateway)
    private readonly embeddings: IEmbeddingGateway,
    @inject(TOKENS.LlmUsageRepository)
    private readonly usage: ILlmUsageRepository,
    @inject(GenerateThumbnail)
    private readonly generateThumbnail: GenerateThumbnail
  ) {}

  async execute({
    documentId,
    workspaceId,
    isFinalAttempt,
    onThumbnail,
  }: IProcessDocumentCommand): Promise<TProcessDocumentOutcome> {
    const document = await this.repo.findById(workspaceId, documentId)
    if (!document) return "skipped"
    if (document.status === "ready") return "skipped"

    try {
      await this.repo.startStep(workspaceId, documentId, "extracting")

      const bytes = await this.storage.getObject(document.r2Key)

      // First, so the preview shows while text is still extracted
      onThumbnail?.(await this.thumbnail(workspaceId, documentId, bytes))

      const extracted = await this.extractor.extract(bytes, document.mimeType)
      const drafts = chunkText(extracted.pages, this.tokenizer)

      // Retrying will not find text that is not there
      if (drafts.length === 0) {
        await this.repo.markFailed(workspaceId, documentId, NO_TEXT_ERROR)
        return "failed"
      }

      await this.repo.startStep(workspaceId, documentId, "embedding")

      const result = await this.embed(
        workspaceId,
        drafts.map((d) => d.content)
      )

      const chunks = drafts.map((d, index) => ({
        ...d,
        embedding: result.embeddings[index],
      }))

      await this.repo.replaceChunksAndMarkReady(workspaceId, documentId, {
        pageCount: extracted.pageCount,
        chunks,
      })

      return "ready"
    } catch (error) {
      if (isFinalAttempt) {
        await this.repo.markFailed(
          workspaceId,
          documentId,
          toUserMessage(error)
        )
      }

      throw error
    }
  }

  private async thumbnail(
    workspaceId: string,
    documentId: string,
    bytes: Uint8Array
  ): Promise<TThumbnailResult> {
    try {
      return {
        outcome: await this.generateThumbnail.execute({
          workspaceId,
          documentId,
          bytes,
        }),
      }
    } catch (error) {
      return { outcome: "failed", error }
    }
  }

  // Records usage even when a later batch fails: the earlier ones were billed
  private async embed(workspaceId: string, texts: string[]) {
    const recordUsage = async (usage: IEmbeddingUsage) => {
      await this.usage.record({
        workspaceId,
        userId: null,
        kind: "embed",
        model: usage.model,
        inputTokens: usage.inputTokens,
        outputTokens: 0,
        costUsd: usage.costUsd,
        latencyMs: usage.latencyMs,
      })
    }

    try {
      const result = await this.embeddings.embed(texts)

      await recordUsage(result)

      return result
    } catch (error) {
      if (error instanceof EmbeddingFailedError) await recordUsage(error.usage)
      throw error
    }
  }
}
