import { sql } from "drizzle-orm"
import {
  AnyPgColumn,
  bigint,
  boolean,
  customType,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  vector,
} from "drizzle-orm/pg-core"
import { organization, user } from "./auth-schema"

export * from "./auth-schema"

// Must match EMBEDDING_DIMENSIONS in core/env.ts
export const EMBEDDING_DIMENSIONS = 1536

const tsvector = customType<{ data: string }>({
  dataType() {
    return "tsvector"
  },
})

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
}

export const documentVisibility = pgEnum("document_visibility", [
  "workspace",
  "restricted",
])

export const documentStatus = pgEnum("document_status", [
  "uploaded",
  "extracting",
  "embedding",
  "ready",
  "failed",
])

export const permissionSubjectType = pgEnum("permission_subject_type", [
  "user",
  "role",
])

export const permissionAccess = pgEnum("permission_access", ["read", "manage"])

export const llmUsageKind = pgEnum("llm_usage_kind", ["embed", "chat"])

export const folders = pgTable(
  "folders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    // null = workspace root; only empty folders can be deleted
    parentId: uuid("parent_id").references((): AnyPgColumn => folders.id, {
      onDelete: "no action",
    }),
    name: text("name").notNull(),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id),
    // Effective ACL, copied from the parent while inherits_acl is true
    visibility: documentVisibility("visibility").default("workspace").notNull(),
    inheritsAcl: boolean("inherits_acl").default(false).notNull(),
    ...timestamps,
  },
  (t) => [
    index("folders_workspace_parent_idx").on(t.workspaceId, t.parentId),
    // Sibling names are unique, ignoring case (root and nested separately)
    uniqueIndex("folders_root_name_uidx")
      .on(t.workspaceId, sql`lower(${t.name})`)
      .where(sql`${t.parentId} is null`),
    uniqueIndex("folders_parent_name_uidx")
      .on(t.parentId, sql`lower(${t.name})`)
      .where(sql`${t.parentId} is not null`),
  ]
)

export const folderPermissions = pgTable(
  "folder_permissions",
  {
    folderId: uuid("folder_id")
      .notNull()
      .references(() => folders.id, { onDelete: "cascade" }),
    subjectType: permissionSubjectType("subject_type").notNull(),
    // user id or role name, depending on subject_type
    subjectId: text("subject_id").notNull(),
    access: permissionAccess("access").default("read").notNull(),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    primaryKey({ columns: [t.folderId, t.subjectType, t.subjectId] }),
    index("folder_permissions_subject_idx").on(t.subjectType, t.subjectId),
  ]
)

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    uploadedBy: text("uploaded_by")
      .notNull()
      .references(() => user.id),
    title: text("title").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
    sha256: text("sha256").notNull(),
    r2Key: text("r2_key").notNull(),
    // null = workspace root
    folderId: uuid("folder_id").references(() => folders.id, {
      onDelete: "no action",
    }),
    // Effective ACL, copied from the folder while inherits_acl is true
    visibility: documentVisibility("visibility").default("workspace").notNull(),
    inheritsAcl: boolean("inherits_acl").default(false).notNull(),
    status: documentStatus("status").default("uploaded").notNull(),
    attempts: integer("attempts").default(0).notNull(),
    error: text("error"),
    pageCount: integer("page_count"),
    // Worker-made WebP preview in R2; null until made or for unsupported types
    thumbnailKey: text("thumbnail_key"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("documents_workspace_sha256_uidx").on(t.workspaceId, t.sha256),
    index("documents_workspace_folder_idx").on(t.workspaceId, t.folderId),
    index("documents_workspace_status_updated_idx").on(
      t.workspaceId,
      t.status,
      t.updatedAt
    ),
    // Reconciliation scans every workspace for rows stuck in progress
    index("documents_in_progress_updated_idx")
      .on(t.updatedAt)
      .where(sql`${t.status} in ('uploaded', 'extracting', 'embedding')`),
  ]
)

export const documentPermissions = pgTable(
  "document_permissions",
  {
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    subjectType: permissionSubjectType("subject_type").notNull(),
    // user id or role name, depending on subject_type
    subjectId: text("subject_id").notNull(),
    access: permissionAccess("access").default("read").notNull(),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    primaryKey({ columns: [t.documentId, t.subjectType, t.subjectId] }),
    index("document_permissions_subject_idx").on(t.subjectType, t.subjectId),
  ]
)

export const uploadRequests = pgTable(
  "upload_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    idempotencyKey: text("idempotency_key").notNull(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    uniqueIndex("upload_requests_user_key_uidx").on(t.userId, t.idempotencyKey),
  ]
)

export const chunks = pgTable(
  "chunks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    ordinal: integer("ordinal").notNull(),
    page: integer("page"),
    content: text("content").notNull(),
    tokenCount: integer("token_count").notNull(),
    embedding: vector("embedding", { dimensions: EMBEDDING_DIMENSIONS }),
    // 'simple' config: content is mixed English + Greek
    tsv: tsvector("tsv").generatedAlwaysAs(sql`to_tsvector('simple', content)`),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    uniqueIndex("chunks_document_ordinal_uidx").on(t.documentId, t.ordinal),
    index("chunks_embedding_hnsw_idx").using(
      "hnsw",
      t.embedding.op("vector_cosine_ops")
    ),
    index("chunks_tsv_gin_idx").using("gin", t.tsv),
    index("chunks_workspace_document_idx").on(t.workspaceId, t.documentId),
  ]
)

export const llmUsage = pgTable(
  "llm_usage",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    // null for worker-side embedding calls
    userId: text("user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    kind: llmUsageKind("kind").notNull(),
    model: text("model").notNull(),
    inputTokens: integer("input_tokens").default(0).notNull(),
    outputTokens: integer("output_tokens").default(0).notNull(),
    costUsd: numeric("cost_usd", { precision: 12, scale: 6 })
      .default("0")
      .notNull(),
    latencyMs: integer("latency_ms").notNull(),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    index("llm_usage_workspace_created_idx").on(t.workspaceId, t.createdAt),
  ]
)

export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    actorId: text("actor_id").references(() => user.id, {
      onDelete: "set null",
    }),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id"),
    meta: jsonb("meta").$type<Record<string, unknown>>(),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    index("audit_log_workspace_created_idx").on(t.workspaceId, t.createdAt),
  ]
)

export const conversationTurnStatus = pgEnum("conversation_turn_status", [
  "answering",
  "complete",
  "stopped",
  "failed",
])

// Citations as they were when the answer was written; access is rechecked on read
export type TStoredCitation = {
  n: number
  documentId: string
  title: string
  page: number | null
  ordinal: number
}

export const conversations = pgTable(
  "conversations",
  {
    // Generated by the client so a new chat has its URL before the first answer
    id: uuid("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    ...timestamps,
  },
  (t) => [
    index("conversations_workspace_user_updated_idx").on(
      t.workspaceId,
      t.userId,
      t.updatedAt.desc()
    ),
  ]
)

export const conversationTurns = pgTable(
  "conversation_turns",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    // The chat client's message id: a retry of the same question reuses the turn
    clientMessageId: text("client_message_id").notNull(),
    question: text("question").notNull(),
    answer: text("answer").default("").notNull(),
    citations: jsonb("citations")
      .$type<TStoredCitation[]>()
      .default(sql`'[]'::jsonb`)
      .notNull(),
    status: conversationTurnStatus("status").default("answering").notNull(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("conversation_turns_conversation_message_uidx").on(
      t.conversationId,
      t.clientMessageId
    ),
    index("conversation_turns_conversation_created_idx").on(
      t.conversationId,
      t.createdAt
    ),
  ]
)

export const agentActionKind = pgEnum("agent_action_kind", [
  "create_folder",
  "rename_folder",
  "rename_document",
  "move_items",
])

export const agentActionStatus = pgEnum("agent_action_status", [
  "pending",
  "running",
  "done",
  "failed",
  "rejected",
  "expired",
])

// Changes the Ask agent proposed; nothing runs until the user approves the card
export const agentActions = pgTable(
  "agent_actions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    // Only this user can approve it, and it runs with their access at that time
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    turnId: uuid("turn_id")
      .notNull()
      .references(() => conversationTurns.id, { onDelete: "cascade" }),
    kind: agentActionKind("kind").notNull(),
    args: jsonb("args").$type<Record<string, unknown>>().notNull(),
    // Names as they were when proposed, for the card
    summary: jsonb("summary").$type<Record<string, unknown>>().notNull(),
    status: agentActionStatus("status").default("pending").notNull(),
    result: jsonb("result").$type<Record<string, unknown>>(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    // The turn was asked again: this card belongs to the earlier attempt
    supersededAt: timestamp("superseded_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("agent_actions_conversation_created_idx").on(
      t.conversationId,
      t.createdAt
    ),
  ]
)
