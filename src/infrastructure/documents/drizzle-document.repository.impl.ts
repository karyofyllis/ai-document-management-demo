import { and, asc, desc, eq, exists, inArray, lt, or, sql } from "drizzle-orm"
import {
  chunks,
  documentPermissions,
  documents,
  uploadRequests,
} from "@/db/schema"
import {
  IDocumentGrant,
  IReadableDocument,
  IReaderScope,
  rolesCoveredBy,
  TGrantAccess,
} from "@/domain/documents/entities/document-access.entity"
import {
  IDocument,
  TDocumentVisibility,
} from "@/domain/documents/entities/document.entity"
import {
  ICreateDocumentInput,
  IDocumentRepository,
  IProcessedDocument,
  TProcessingStep,
} from "@/domain/documents/ports/document.repository"
import { AppError } from "@/domain/shared/app-error"
import { TDb } from "@/infrastructure/db/client"

const documentColumns = {
  id: documents.id,
  workspaceId: documents.workspaceId,
  uploadedBy: documents.uploadedBy,
  title: documents.title,
  mimeType: documents.mimeType,
  sizeBytes: documents.sizeBytes,
  sha256: documents.sha256,
  r2Key: documents.r2Key,
  visibility: documents.visibility,
  status: documents.status,
  error: documents.error,
  pageCount: documents.pageCount,
  createdAt: documents.createdAt,
  updatedAt: documents.updatedAt,
}

// A grant on this document row that applies to the reader
const matchingGrant = (scope: IReaderScope, access?: TGrantAccess) =>
  exists(
    sql`(select 1 from ${documentPermissions} where ${and(
      eq(documentPermissions.documentId, documents.id),
      or(
        and(
          eq(documentPermissions.subjectType, "user"),
          eq(documentPermissions.subjectId, scope.userId)
        ),
        and(
          eq(documentPermissions.subjectType, "role"),
          inArray(documentPermissions.subjectId, rolesCoveredBy(scope.role))
        )
      ),
      access && eq(documentPermissions.access, access)
    )})`
  )

// SQL twin of canReadDocument; Phase 5 search reuses it inside the vector query
export const readableWhere = (scope: IReaderScope) =>
  and(
    eq(documents.workspaceId, scope.workspaceId),
    scope.seesAll
      ? undefined
      : or(
          eq(documents.visibility, "workspace"),
          eq(documents.uploadedBy, scope.userId),
          matchingGrant(scope)
        )
  )

// SQL twin of canManageDocument
const canManageSelect = (scope: IReaderScope) =>
  scope.seesAll
    ? sql<boolean>`true`
    : sql<boolean>`(${or(
        eq(documents.uploadedBy, scope.userId),
        matchingGrant(scope, "manage")
      )})`

// Each row carries a 1536-float vector; keep statements a reasonable size
const CHUNK_INSERT_BATCH = 100
const STUCK_SCAN_LIMIT = 500

export class DrizzleDocumentRepository implements IDocumentRepository {
  constructor(private readonly db: TDb) {}

  async findById(workspaceId: string, id: string): Promise<IDocument | null> {
    const [row] = await this.db
      .select(documentColumns)
      .from(documents)
      .where(and(eq(documents.workspaceId, workspaceId), eq(documents.id, id)))
      .limit(1)

    return row ?? null
  }

  async findBySha256(
    workspaceId: string,
    sha256: string
  ): Promise<IDocument | null> {
    const [row] = await this.db
      .select(documentColumns)
      .from(documents)
      .where(
        and(
          eq(documents.workspaceId, workspaceId),
          eq(documents.sha256, sha256)
        )
      )
      .limit(1)

    return row ?? null
  }

  async create(input: ICreateDocumentInput) {
    // A concurrent upload of the same file may insert first
    const [created] = await this.db
      .insert(documents)
      .values(input)
      .onConflictDoNothing({
        target: [documents.workspaceId, documents.sha256],
      })
      .returning(documentColumns)

    if (created) return created

    const existing = await this.findBySha256(input.workspaceId, input.sha256)
    if (!existing) throw new AppError("INTERNAL", 500, "Document not saved")

    return existing
  }

  async findUploadRequest(userId: string, idempotencyKey: string) {
    const [row] = await this.db
      .select({
        documentId: uploadRequests.documentId,
        workspaceId: documents.workspaceId,
      })
      .from(uploadRequests)
      .innerJoin(documents, eq(documents.id, uploadRequests.documentId))
      .where(
        and(
          eq(uploadRequests.userId, userId),
          eq(uploadRequests.idempotencyKey, idempotencyKey)
        )
      )
      .limit(1)

    return row ?? null
  }

  async recordUploadRequest(
    userId: string,
    idempotencyKey: string,
    documentId: string
  ) {
    await this.db
      .insert(uploadRequests)
      .values({ userId, idempotencyKey, documentId })
      .onConflictDoNothing({
        target: [uploadRequests.userId, uploadRequests.idempotencyKey],
      })
  }

  async listReadable(scope: IReaderScope): Promise<IReadableDocument[]> {
    return await this.db
      .select({ ...documentColumns, canManage: canManageSelect(scope) })
      .from(documents)
      .where(readableWhere(scope))
      .orderBy(desc(documents.createdAt))
  }

  async findReadable(
    scope: IReaderScope,
    id: string
  ): Promise<IReadableDocument | null> {
    const [row] = await this.db
      .select({ ...documentColumns, canManage: canManageSelect(scope) })
      .from(documents)
      .where(and(readableWhere(scope), eq(documents.id, id)))
      .limit(1)

    return row ?? null
  }

  async findReadableIds(scope: IReaderScope, ids: string[]) {
    if (ids.length === 0) return []

    const rows = await this.db
      .select({ id: documents.id })
      .from(documents)
      .where(and(readableWhere(scope), inArray(documents.id, ids)))

    return rows.map((r) => r.id)
  }

  async findGrants(
    workspaceId: string,
    documentId: string
  ): Promise<IDocumentGrant[]> {
    return await this.db
      .select({
        subjectType: documentPermissions.subjectType,
        subjectId: documentPermissions.subjectId,
        access: documentPermissions.access,
      })
      .from(documentPermissions)
      .innerJoin(documents, eq(documents.id, documentPermissions.documentId))
      .where(
        and(
          eq(documents.workspaceId, workspaceId),
          eq(documentPermissions.documentId, documentId)
        )
      )
      .orderBy(asc(documentPermissions.createdAt))
  }

  async updateSharing(
    workspaceId: string,
    documentId: string,
    visibility: TDocumentVisibility,
    grants: IDocumentGrant[]
  ) {
    await this.db.transaction(async (tx) => {
      // Locks the row, so two concurrent shares apply one after the other
      const [updated] = await tx
        .update(documents)
        .set({ visibility })
        .where(
          and(
            eq(documents.workspaceId, workspaceId),
            eq(documents.id, documentId)
          )
        )
        .returning({ id: documents.id })

      if (!updated) throw new AppError("NOT_FOUND", 404, "Document not found")

      await tx
        .delete(documentPermissions)
        .where(eq(documentPermissions.documentId, documentId))

      if (grants.length === 0) return

      await tx
        .insert(documentPermissions)
        .values(grants.map((g) => ({ ...g, documentId })))
    })
  }

  async startStep(workspaceId: string, id: string, step: TProcessingStep) {
    await this.db
      .update(documents)
      .set({
        status: step,
        error: null,
        ...(step === "extracting" && {
          attempts: sql`${documents.attempts} + 1`,
        }),
      })
      .where(and(eq(documents.workspaceId, workspaceId), eq(documents.id, id)))
  }

  async markFailed(workspaceId: string, id: string, error: string) {
    await this.db
      .update(documents)
      .set({ status: "failed", error: error.slice(0, 500) })
      .where(and(eq(documents.workspaceId, workspaceId), eq(documents.id, id)))
  }

  async replaceChunksAndMarkReady(
    workspaceId: string,
    id: string,
    processed: IProcessedDocument
  ) {
    await this.db.transaction(async (tx) => {
      await tx
        .delete(chunks)
        .where(
          and(eq(chunks.workspaceId, workspaceId), eq(chunks.documentId, id))
        )

      for (let i = 0; i < processed.chunks.length; i += CHUNK_INSERT_BATCH) {
        const batch = processed.chunks.slice(i, i + CHUNK_INSERT_BATCH)

        await tx.insert(chunks).values(
          batch.map((c) => ({
            documentId: id,
            workspaceId,
            ordinal: c.ordinal,
            page: c.page,
            content: c.content,
            tokenCount: c.tokenCount,
            embedding: c.embedding,
          }))
        )
      }

      await tx
        .update(documents)
        .set({ status: "ready", error: null, pageCount: processed.pageCount })
        .where(
          and(eq(documents.workspaceId, workspaceId), eq(documents.id, id))
        )
    })
  }

  // Not scoped by workspace on purpose: the reconciliation job scans all of them
  async findStuck(updatedBefore: Date) {
    return await this.db
      .select({
        id: documents.id,
        workspaceId: documents.workspaceId,
        status: documents.status,
      })
      .from(documents)
      .where(
        and(
          inArray(documents.status, ["uploaded", "extracting", "embedding"]),
          lt(documents.updatedAt, updatedBefore)
        )
      )
      .orderBy(asc(documents.updatedAt))
      .limit(STUCK_SCAN_LIMIT)
  }
}
