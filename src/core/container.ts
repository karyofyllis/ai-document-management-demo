import { env } from "@/core/env"
import { AskQuestion } from "@/domain/ask/use-cases/ask-question.use-case"
import { DeleteConversation } from "@/domain/ask/use-cases/delete-conversation.use-case"
import { GetConversation } from "@/domain/ask/use-cases/get-conversation.use-case"
import { ListConversations } from "@/domain/ask/use-cases/list-conversations.use-case"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { FolderAccess } from "@/domain/documents/lib/folder-access"
import { CompleteUpload } from "@/domain/documents/use-cases/complete-upload.use-case"
import { GetDocumentSharing } from "@/domain/documents/use-cases/get-document-sharing.use-case"
import { BackfillThumbnails } from "@/domain/documents/use-cases/backfill-thumbnails.use-case"
import { GenerateThumbnail } from "@/domain/documents/use-cases/generate-thumbnail.use-case"
import { GetDocument } from "@/domain/documents/use-cases/get-document.use-case"
import { GetDownloadUrl } from "@/domain/documents/use-cases/get-download-url.use-case"
import { GetThumbnail } from "@/domain/documents/use-cases/get-thumbnail.use-case"
import { CreateFolder } from "@/domain/documents/use-cases/create-folder.use-case"
import { DeleteFolder } from "@/domain/documents/use-cases/delete-folder.use-case"
import { GetFolderSharing } from "@/domain/documents/use-cases/get-folder-sharing.use-case"
import { ListFolders } from "@/domain/documents/use-cases/list-folders.use-case"
import { MoveDocument } from "@/domain/documents/use-cases/move-document.use-case"
import { MoveFolder } from "@/domain/documents/use-cases/move-folder.use-case"
import { RenameFolder } from "@/domain/documents/use-cases/rename-folder.use-case"
import { ResetDocumentSharing } from "@/domain/documents/use-cases/reset-document-sharing.use-case"
import { ResetFolderSharing } from "@/domain/documents/use-cases/reset-folder-sharing.use-case"
import { UpdateFolderSharing } from "@/domain/documents/use-cases/update-folder-sharing.use-case"
import { ListDocuments } from "@/domain/documents/use-cases/list-documents.use-case"
import { ProcessDocument } from "@/domain/documents/use-cases/process-document.use-case"
import { ReconcileDocuments } from "@/domain/documents/use-cases/reconcile-documents.use-case"
import { SearchItems } from "@/domain/documents/use-cases/search-items.use-case"
import { RequestUpload } from "@/domain/documents/use-cases/request-upload.use-case"
import { UpdateDocumentSharing } from "@/domain/documents/use-cases/update-document-sharing.use-case"
import { AcceptInvitation } from "@/domain/workspaces/use-cases/accept-invitation.use-case"
import { CreateWorkspace } from "@/domain/workspaces/use-cases/create-workspace.use-case"
import { GetInvitation } from "@/domain/workspaces/use-cases/get-invitation.use-case"
import { InviteMember } from "@/domain/workspaces/use-cases/invite-member.use-case"
import { ListMembers } from "@/domain/workspaces/use-cases/list-members.use-case"
import { ListMyWorkspaces } from "@/domain/workspaces/use-cases/list-my-workspaces.use-case"
import { RequireMember } from "@/domain/workspaces/use-cases/require-member.use-case"
import { AiSdkChatModelGateway } from "@/infrastructure/ai/ai-sdk-chat-model.gateway.impl"
import { OpenAiEmbeddingGateway } from "@/infrastructure/ai/openai-embedding.gateway.impl"
import { TiktokenTokenizer } from "@/infrastructure/ai/tiktoken-tokenizer.impl"
import { DrizzleConversationRepository } from "@/infrastructure/ask/drizzle-conversation.repository.impl"
import { DrizzleRetrieverGateway } from "@/infrastructure/ask/drizzle-retriever.gateway.impl"
import { db } from "@/infrastructure/db/client"
import { DrizzleDocumentRepository } from "@/infrastructure/documents/drizzle-document.repository.impl"
import { DrizzleFolderRepository } from "@/infrastructure/documents/drizzle-folder.repository.impl"
import { TikaTextExtractorGateway } from "@/infrastructure/extraction/tika-text-extractor.gateway.impl"
import { BullMqDocumentQueueGateway } from "@/infrastructure/queue/bullmq-document-queue.gateway.impl"
import { R2StorageGateway } from "@/infrastructure/storage/r2-storage.gateway.impl"
import { CanvasThumbnailGateway } from "@/infrastructure/thumbnails/canvas-thumbnail.gateway.impl"
import { DrizzleLlmUsageRepository } from "@/infrastructure/usage/drizzle-llm-usage.repository.impl"
import { DrizzleInvitationRepository } from "@/infrastructure/workspaces/drizzle-invitation.repository.impl"
import { DrizzleWorkspaceRepository } from "@/infrastructure/workspaces/drizzle-workspace.repository.impl"

// Composition root: the only place that wires ports to implementations
const workspaceRepo = new DrizzleWorkspaceRepository(db)
const invitationRepo = new DrizzleInvitationRepository(db)
const documentRepo = new DrizzleDocumentRepository(db)
const folderRepo = new DrizzleFolderRepository(db)
const storage = new R2StorageGateway({
  accountId: env.R2_ACCOUNT_ID,
  accessKeyId: env.R2_ACCESS_KEY_ID,
  secretAccessKey: env.R2_SECRET_ACCESS_KEY,
  bucket: env.R2_BUCKET,
})
const documentQueue = new BullMqDocumentQueueGateway(env.JOB_MAX_ATTEMPTS)
const thumbnails = new CanvasThumbnailGateway()
const generateThumbnail = new GenerateThumbnail(
  documentRepo,
  storage,
  thumbnails
)
const llmUsageRepo = new DrizzleLlmUsageRepository(db)
const textExtractor = new TikaTextExtractorGateway({
  url: env.TIKA_URL,
  timeoutMs: env.TIKA_TIMEOUT_MS,
})
const tokenizer = new TiktokenTokenizer()
const embeddings = new OpenAiEmbeddingGateway({
  apiKey: env.OPENAI_API_KEY,
  model: env.EMBEDDING_MODEL,
  dimensions: env.EMBEDDING_DIMENSIONS,
})
const retriever = new DrizzleRetrieverGateway(db)
const conversationRepo = new DrizzleConversationRepository(db)
const chatModel = new AiSdkChatModelGateway({
  provider: env.CHAT_PROVIDER,
  model: env.CHAT_MODEL,
  anthropicApiKey: env.ANTHROPIC_API_KEY,
  openAiApiKey: env.OPENAI_API_KEY,
  temperature: env.CHAT_TEMPERATURE,
  maxOutputTokens: env.CHAT_MAX_TOKENS,
})

const requireMember = new RequireMember(workspaceRepo)
const getInvitation = new GetInvitation(invitationRepo)
const allowedDocuments = new AllowedDocuments(requireMember)
const folderAccess = new FolderAccess(folderRepo)

export const container = {
  requireMember,
  getInvitation,
  allowedDocuments,
  createWorkspace: new CreateWorkspace(workspaceRepo),
  listMyWorkspaces: new ListMyWorkspaces(workspaceRepo),
  listMembers: new ListMembers(requireMember, workspaceRepo),
  inviteMember: new InviteMember(requireMember, workspaceRepo, invitationRepo),
  acceptInvitation: new AcceptInvitation(getInvitation, invitationRepo),
  requestUpload: new RequestUpload(
    allowedDocuments,
    folderAccess,
    documentRepo,
    storage,
    env.UPLOAD_MAX_BYTES
  ),
  completeUpload: new CompleteUpload(
    allowedDocuments,
    documentRepo,
    storage,
    documentQueue
  ),
  listDocuments: new ListDocuments(
    allowedDocuments,
    folderAccess,
    documentRepo
  ),
  getDocument: new GetDocument(allowedDocuments, documentRepo),
  getDownloadUrl: new GetDownloadUrl(allowedDocuments, documentRepo, storage),
  searchItems: new SearchItems(allowedDocuments, folderAccess, documentRepo),
  getThumbnail: new GetThumbnail(allowedDocuments, documentRepo, storage),
  generateThumbnail,
  backfillThumbnails: new BackfillThumbnails(
    documentRepo,
    thumbnails,
    generateThumbnail
  ),
  getDocumentSharing: new GetDocumentSharing(
    allowedDocuments,
    documentRepo,
    folderRepo
  ),
  resetDocumentSharing: new ResetDocumentSharing(
    allowedDocuments,
    documentRepo
  ),
  moveDocument: new MoveDocument(allowedDocuments, folderAccess, documentRepo),
  listFolders: new ListFolders(allowedDocuments, folderAccess),
  createFolder: new CreateFolder(allowedDocuments, folderAccess, folderRepo),
  renameFolder: new RenameFolder(allowedDocuments, folderAccess, folderRepo),
  moveFolder: new MoveFolder(allowedDocuments, folderAccess, folderRepo),
  deleteFolder: new DeleteFolder(allowedDocuments, folderAccess, folderRepo),
  getFolderSharing: new GetFolderSharing(
    allowedDocuments,
    folderAccess,
    folderRepo
  ),
  updateFolderSharing: new UpdateFolderSharing(
    allowedDocuments,
    folderAccess,
    folderRepo,
    workspaceRepo
  ),
  resetFolderSharing: new ResetFolderSharing(
    allowedDocuments,
    folderAccess,
    folderRepo
  ),
  updateDocumentSharing: new UpdateDocumentSharing(
    allowedDocuments,
    documentRepo,
    workspaceRepo
  ),
  processDocument: new ProcessDocument(
    documentRepo,
    storage,
    textExtractor,
    tokenizer,
    embeddings,
    llmUsageRepo
  ),
  askQuestion: new AskQuestion(
    allowedDocuments,
    embeddings,
    retriever,
    chatModel,
    llmUsageRepo,
    conversationRepo
  ),
  listConversations: new ListConversations(allowedDocuments, conversationRepo),
  getConversation: new GetConversation(
    allowedDocuments,
    conversationRepo,
    documentRepo
  ),
  deleteConversation: new DeleteConversation(
    allowedDocuments,
    conversationRepo
  ),
  reconcileDocuments: new ReconcileDocuments(
    documentRepo,
    storage,
    documentQueue,
    env.RECONCILE_STUCK_AFTER_MINUTES
  ),
}
