import { ServiceIdentifier } from "inversify"
import { IAgentActionRepository } from "@/domain/agent/ports/agent-action.repository"
import { IChatModelGateway } from "@/domain/ask/ports/chat-model.gateway"
import { IConversationRepository } from "@/domain/ask/ports/conversation.repository"
import { IRetrieverGateway } from "@/domain/ask/ports/retriever.gateway"
import { IDocumentQueueGateway } from "@/domain/documents/ports/document-queue.gateway"
import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { IEmbeddingGateway } from "@/domain/documents/ports/embedding.gateway"
import { IFolderRepository } from "@/domain/documents/ports/folder.repository"
import { ILlmUsageRepository } from "@/domain/documents/ports/llm-usage.repository"
import { IStorageGateway } from "@/domain/documents/ports/storage.gateway"
import { ITextExtractorGateway } from "@/domain/documents/ports/text-extractor.gateway"
import { IThumbnailGateway } from "@/domain/documents/ports/thumbnail.gateway"
import { ITokenizer } from "@/domain/documents/ports/tokenizer.gateway"
import { IAuditLogRepository } from "@/domain/shared/ports/audit-log.repository"
import {
  IRateLimit,
  IRateLimiterGateway,
} from "@/domain/shared/ports/rate-limiter.gateway"
import { IUsageReportRepository } from "@/domain/usage/ports/usage-report.repository"
import { IInvitationRepository } from "@/domain/workspaces/ports/invitation.repository"
import { IWorkspaceRepository } from "@/domain/workspaces/ports/workspace.repository"

const token = <T>(name: string): ServiceIdentifier<T> => Symbol.for(name)

// DI keys for ports and settings; use cases are keyed by their class
export const TOKENS = {
  AgentActionRepository: token<IAgentActionRepository>("AgentActionRepository"),
  AuditLogRepository: token<IAuditLogRepository>("AuditLogRepository"),
  ChatModelGateway: token<IChatModelGateway>("ChatModelGateway"),
  ConversationRepository: token<IConversationRepository>(
    "ConversationRepository"
  ),
  RetrieverGateway: token<IRetrieverGateway>("RetrieverGateway"),
  DocumentQueueGateway: token<IDocumentQueueGateway>("DocumentQueueGateway"),
  DocumentRepository: token<IDocumentRepository>("DocumentRepository"),
  EmbeddingGateway: token<IEmbeddingGateway>("EmbeddingGateway"),
  FolderRepository: token<IFolderRepository>("FolderRepository"),
  LlmUsageRepository: token<ILlmUsageRepository>("LlmUsageRepository"),
  RateLimiterGateway: token<IRateLimiterGateway>("RateLimiterGateway"),
  StorageGateway: token<IStorageGateway>("StorageGateway"),
  TextExtractorGateway: token<ITextExtractorGateway>("TextExtractorGateway"),
  ThumbnailGateway: token<IThumbnailGateway>("ThumbnailGateway"),
  Tokenizer: token<ITokenizer>("Tokenizer"),
  UsageReportRepository: token<IUsageReportRepository>("UsageReportRepository"),
  InvitationRepository: token<IInvitationRepository>("InvitationRepository"),
  WorkspaceRepository: token<IWorkspaceRepository>("WorkspaceRepository"),
  UploadMaxBytes: token<number>("UploadMaxBytes"),
  UploadRateLimit: token<IRateLimit>("UploadRateLimit"),
  AskRateLimit: token<IRateLimit>("AskRateLimit"),
  ChatMaxOutputTokens: token<number>("ChatMaxOutputTokens"),
  ReconcileStuckAfterMinutes: token<number>("ReconcileStuckAfterMinutes"),
}
