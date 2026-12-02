import {
  and,
  asc,
  desc,
  eq,
  exists,
  ilike,
  inArray,
  isNull,
  lt,
  ne,
  or,
  sql,
} from "drizzle-orm"
import {
  chunks,
  documentPermissions,
  documents,
  uploadRequests,
  user,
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
import { isUuid } from "@/domain/shared/ids"
import { containsPattern } from "@/infrastructure/documents/like-pattern"
import { TDb } from "@/infrastructure/db/client"
import {
  folderAclOf,
  lockWorkspace,
  replaceDocumentAcl,
  TTx,
} from "@/infrastructure/documents/folder-acl.sql"
import { inject, injectable } from "@/domain/shared/di"
import { INFRA_TOKENS } from "@/infrastructure/tokens"

const documentColumns = {
  id: documents.id,
  workspaceId: documents.workspaceId,
  uploadedBy: documents.uploadedBy,
  title: documents.title,
  mimeType: documents.mimeType,
  sizeBytes: documents.sizeBytes,
  sha256: documents.sha256,
  r2Key: documents.r2Key,
  folderId: documents.folderId,
  visibility: documents.visibility,
  inheritsAcl: documents.inheritsAcl,
  status: documents.status,
  error: documents.error,
  pageCount: documents.pageCount,
  thumbnailKey: documents.thumbnailKey,
  createdAt: documents.createdAt,
  updatedAt: documents.updatedAt,
}

const uploadedByNameSelect = sql<
  string | null
>`(select ${user.name} from ${user} where ${user.id} = ${documents.uploadedBy})`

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

// Root has no row: documents at the root have folder_id null
const inFolderWhere = (folderId: string | null) =>
  folderId === null
    ? isNull(documents.folderId)
    : eq(documents.folderId, folderId)

// Default sharing (whole workspace, no grants) follows a folder on move
const hasDefaultSharing = async (tx: TTx, id: string) => {
  const [document] = await tx
    .select({ visibility: documents.visibility })
    .from(documents)
    .where(eq(documents.id, id))
  const [grant] = await tx
    .select({ id: documentPermissions.subjectId })
    .from(documentPermissions)
    .where(eq(documentPermissions.documentId, id))
    .limit(1)

  return document?.visibility === "workspace" && !grant
}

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

@injectable()
export class DrizzleDocumentRepository implements IDocumentRepository {
  constructor(@inject(INFRA_TOKENS.Db) private readonly db: TDb) {}

  async findById(workspaceId: string, id: string): Promise<IDocument | null> {
    // A malformed id is just "not found", not a Postgres cast error
    if (!isUuid(id)) return null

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
    const created = await this.db.transaction(async (tx) => {
      const { folderId } = input
      if (folderId) await lockWorkspace(tx, input.workspaceId)

      const folderAcl = folderId
        ? await folderAclOf(tx, input.workspaceId, folderId)
        : null
      if (folderId && !folderAcl) {
        throw new AppError("NOT_FOUND", 404, "Folder not found")
      }

      const [row] = await tx
        .insert(documents)
        .values({
          ...input,
          visibility: folderAcl?.visibility ?? "workspace",
          inheritsAcl: !!folderAcl,
        })
        .onConflictDoNothing({
          target: [documents.workspaceId, documents.sha256],
        })
        .returning(documentColumns)

      if (row && folderAcl) await replaceDocumentAcl(tx, [row.id], folderAcl)

      return row
    })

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
      .select({
        ...documentColumns,
        canManage: canManageSelect(scope),
        uploadedByName: uploadedByNameSelect,
      })
      .from(documents)
      .where(readableWhere(scope))
      .orderBy(desc(documents.createdAt))
  }

  async listReadableIn(
    scope: IReaderScope,
    folderId: string | null
  ): Promise<IReadableDocument[]> {
    return await this.db
      .select({
        ...documentColumns,
        canManage: canManageSelect(scope),
        uploadedByName: uploadedByNameSelect,
      })
      .from(documents)
      .where(and(readableWhere(scope), inFolderWhere(folderId)))
      .orderBy(desc(documents.createdAt))
  }

  async findReadable(
    scope: IReaderScope,
    id: string
  ): Promise<IReadableDocument | null> {
    if (!isUuid(id)) return null

    const [row] = await this.db
      .select({
        ...documentColumns,
        canManage: canManageSelect(scope),
        uploadedByName: uploadedByNameSelect,
      })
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
      // A folder cascade must not overwrite this change halfway
      await lockWorkspace(tx, workspaceId)

      // Locks the row, so two concurrent shares apply one after the other
      const [updated] = await tx
        .update(documents)
        .set({ visibility, inheritsAcl: false })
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

  async rename(workspaceId: string, id: string, title: string) {
    await this.db
      .update(documents)
      .set({ title })
      .where(and(eq(documents.workspaceId, workspaceId), eq(documents.id, id)))
  }

  async move(workspaceId: string, id: string, folderId: string | null) {
    await this.db.transaction(async (tx) => {
      await lockWorkspace(tx, workspaceId)

      const [document] = await tx
        .select({ inheritsAcl: documents.inheritsAcl })
        .from(documents)
        .where(
          and(eq(documents.workspaceId, workspaceId), eq(documents.id, id))
        )
        .for("update")
      const folderAcl = folderId
        ? await folderAclOf(tx, workspaceId, folderId)
        : null
      if (!document || (folderId && !folderAcl)) {
        throw new AppError("NOT_FOUND", 404, "Not found")
      }

      // Default sharing follows the new folder; custom sharing stays
      const inheritsAcl =
        !!folderAcl &&
        (document.inheritsAcl || (await hasDefaultSharing(tx, id)))

      await tx
        .update(documents)
        .set({ folderId, inheritsAcl })
        .where(eq(documents.id, id))

      if (inheritsAcl && folderAcl) {
        await replaceDocumentAcl(tx, [id], folderAcl)
      }
    })
  }

  async resetSharing(workspaceId: string, id: string) {
    await this.db.transaction(async (tx) => {
      await lockWorkspace(tx, workspaceId)

      const [document] = await tx
        .select({ folderId: documents.folderId })
        .from(documents)
        .where(
          and(eq(documents.workspaceId, workspaceId), eq(documents.id, id))
        )
      const folderAcl = document?.folderId
        ? await folderAclOf(tx, workspaceId, document.folderId)
        : null
      if (!folderAcl) {
        throw new AppError("BAD_REQUEST", 400, "Nothing to inherit")
      }

      await tx
        .update(documents)
        .set({ inheritsAcl: true })
        .where(eq(documents.id, id))
      await replaceDocumentAcl(tx, [id], folderAcl)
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

  async searchReadable(scope: IReaderScope, term: string, limit: number) {
    if (!term) return []

    return await this.db
      .select({
        ...documentColumns,
        canManage: canManageSelect(scope),
        uploadedByName: uploadedByNameSelect,
      })
      .from(documents)
      .where(
        and(readableWhere(scope), ilike(documents.title, containsPattern(term)))
      )
      .orderBy(desc(documents.createdAt))
      .limit(limit)
  }

  async setThumbnail(workspaceId: string, id: string, key: string) {
    await this.db
      .update(documents)
      .set({ thumbnailKey: key })
      .where(and(eq(documents.workspaceId, workspaceId), eq(documents.id, id)))
  }

  async listMissingThumbnails(mimeTypes: string[], limit: number) {
    if (mimeTypes.length === 0) return []

    return await this.db
      .select({ id: documents.id, workspaceId: documents.workspaceId })
      .from(documents)
      .where(
        and(
          isNull(documents.thumbnailKey),
          inArray(documents.mimeType, mimeTypes)
        )
      )
      .orderBy(asc(documents.createdAt))
      .limit(limit)
  }

  async markFailed(workspaceId: string, id: string, error: string) {
    await this.db
      .update(documents)
      .set({ status: "failed", error: error.slice(0, 500) })
      .where(
        and(
          eq(documents.workspaceId, workspaceId),
          eq(documents.id, id),
          ne(documents.status, "ready")
        )
      )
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
        r2Key: documents.r2Key,
        sizeBytes: documents.sizeBytes,
        attempts: documents.attempts,
        updatedAt: documents.updatedAt,
      })
      .from(documents)
      .where(
        and(
          inArray(documents.status, ["uploaded", "extracting", "embedding"]),
          lt(documents.updatedAt, updatedBefore)
        )
      )
      .orderBy(sql`${documents.status} = 'uploaded'`, asc(documents.updatedAt))
      .limit(STUCK_SCAN_LIMIT)
  }

  async deleteAbandonedUpload(workspaceId: string, id: string) {
    await this.db
      .delete(documents)
      .where(
        and(
          eq(documents.workspaceId, workspaceId),
          eq(documents.id, id),
          eq(documents.status, "uploaded")
        )
      )
  }
}
