import { Container, Newable } from "inversify"
import { env } from "@/core/env"
import { TOKENS } from "@/domain/shared/tokens"
import { DrizzleAgentActionRepository } from "@/infrastructure/agent/drizzle-agent-action.repository.impl"
import { AiSdkChatModelGateway } from "@/infrastructure/ai/ai-sdk-chat-model.gateway.impl"
import { OpenAiEmbeddingGateway } from "@/infrastructure/ai/openai-embedding.gateway.impl"
import { TiktokenTokenizer } from "@/infrastructure/ai/tiktoken-tokenizer.impl"
import { DrizzleAuditLogRepository } from "@/infrastructure/audit/drizzle-audit-log.repository.impl"
import { DrizzleConversationRepository } from "@/infrastructure/ask/drizzle-conversation.repository.impl"
import { DrizzleRetrieverGateway } from "@/infrastructure/ask/drizzle-retriever.gateway.impl"
import { db } from "@/infrastructure/db/client"
import { DrizzleDocumentRepository } from "@/infrastructure/documents/drizzle-document.repository.impl"
import { DrizzleFolderRepository } from "@/infrastructure/documents/drizzle-folder.repository.impl"
import { TikaTextExtractorGateway } from "@/infrastructure/extraction/tika-text-extractor.gateway.impl"
import { BullMqDocumentQueueGateway } from "@/infrastructure/queue/bullmq-document-queue.gateway.impl"
import { RedisRateLimiterGateway } from "@/infrastructure/redis/redis-rate-limiter.gateway.impl"
import { R2StorageGateway } from "@/infrastructure/storage/r2-storage.gateway.impl"
import { CanvasThumbnailGateway } from "@/infrastructure/thumbnails/canvas-thumbnail.gateway.impl"
import { INFRA_TOKENS } from "@/infrastructure/tokens"
import { DrizzleLlmUsageRepository } from "@/infrastructure/usage/drizzle-llm-usage.repository.impl"
import { DrizzleUsageReportRepository } from "@/infrastructure/usage/drizzle-usage-report.repository.impl"
import { DrizzleInvitationRepository } from "@/infrastructure/workspaces/drizzle-invitation.repository.impl"
import { DrizzleWorkspaceRepository } from "@/infrastructure/workspaces/drizzle-workspace.repository.impl"

// Composition root: the only place that binds ports to implementations.
// Use cases are @injectable classes, so autobind resolves them by class.
const createContainer = () => {
  const container = new Container({ autobind: true, defaultScope: "Singleton" })

  // Settings
  container.bind(INFRA_TOKENS.Db).toConstantValue(db)
  container.bind(INFRA_TOKENS.R2Config).toConstantValue({
    accountId: env.R2_ACCOUNT_ID,
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    bucket: env.R2_BUCKET,
  })
  container.bind(INFRA_TOKENS.TikaConfig).toConstantValue({
    url: env.TIKA_URL,
    timeoutMs: env.TIKA_TIMEOUT_MS,
  })
  container.bind(INFRA_TOKENS.OpenAiEmbeddingConfig).toConstantValue({
    apiKey: env.OPENAI_API_KEY,
    model: env.EMBEDDING_MODEL,
    dimensions: env.EMBEDDING_DIMENSIONS,
  })
  container.bind(INFRA_TOKENS.AiSdkChatModelConfig).toConstantValue({
    provider: env.CHAT_PROVIDER,
    model: env.CHAT_MODEL,
    anthropicApiKey: env.ANTHROPIC_API_KEY,
    openAiApiKey: env.OPENAI_API_KEY,
    temperature: env.CHAT_TEMPERATURE,
    maxOutputTokens: env.CHAT_MAX_TOKENS,
  })
  container
    .bind(INFRA_TOKENS.JobMaxAttempts)
    .toConstantValue(env.JOB_MAX_ATTEMPTS)
  container.bind(TOKENS.UploadMaxBytes).toConstantValue(env.UPLOAD_MAX_BYTES)
  container.bind(TOKENS.UploadRateLimit).toConstantValue({
    capacity: env.RATE_UPLOAD_CAPACITY,
    refillPerSec: env.RATE_UPLOAD_REFILL_PER_SEC,
  })
  container.bind(TOKENS.AskRateLimit).toConstantValue({
    capacity: env.RATE_ASK_TOKENS_CAPACITY,
    refillPerSec: env.RATE_ASK_TOKENS_REFILL_PER_SEC,
  })
  container
    .bind(TOKENS.ChatMaxOutputTokens)
    .toConstantValue(env.CHAT_MAX_TOKENS)
  container
    .bind(TOKENS.ReconcileStuckAfterMinutes)
    .toConstantValue(env.RECONCILE_STUCK_AFTER_MINUTES)

  // Ports
  container.bind(TOKENS.WorkspaceRepository).to(DrizzleWorkspaceRepository)
  container.bind(TOKENS.InvitationRepository).to(DrizzleInvitationRepository)
  container.bind(TOKENS.DocumentRepository).to(DrizzleDocumentRepository)
  container.bind(TOKENS.FolderRepository).to(DrizzleFolderRepository)
  container
    .bind(TOKENS.ConversationRepository)
    .to(DrizzleConversationRepository)
  container.bind(TOKENS.LlmUsageRepository).to(DrizzleLlmUsageRepository)
  container.bind(TOKENS.AgentActionRepository).to(DrizzleAgentActionRepository)
  container.bind(TOKENS.AuditLogRepository).to(DrizzleAuditLogRepository)
  container.bind(TOKENS.UsageReportRepository).to(DrizzleUsageReportRepository)
  container.bind(TOKENS.StorageGateway).to(R2StorageGateway)
  container.bind(TOKENS.RateLimiterGateway).to(RedisRateLimiterGateway)
  container.bind(TOKENS.DocumentQueueGateway).to(BullMqDocumentQueueGateway)
  container.bind(TOKENS.ThumbnailGateway).to(CanvasThumbnailGateway)
  container.bind(TOKENS.TextExtractorGateway).to(TikaTextExtractorGateway)
  container.bind(TOKENS.Tokenizer).to(TiktokenTokenizer)
  container.bind(TOKENS.EmbeddingGateway).to(OpenAiEmbeddingGateway)
  container.bind(TOKENS.RetrieverGateway).to(DrizzleRetrieverGateway)
  container.bind(TOKENS.ChatModelGateway).to(AiSdkChatModelGateway)

  return container
}

// One container per process; kept on globalThis so dev reloads reuse it
const globalForContainer = globalThis as { container?: Container }

export const container = globalForContainer.container ?? createContainer()

globalForContainer.container = container

export const resolve = <T>(useCase: Newable<T>) => {
  return container.get(useCase)
}
