import { and, desc, eq } from "drizzle-orm"
import { documents, uploadRequests } from "@/db/schema"
import { IDocument } from "@/domain/documents/entities/document.entity"
import {
  ICreateDocumentInput,
  IDocumentRepository,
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

  async list(workspaceId: string) {
    return await this.db
      .select(documentColumns)
      .from(documents)
      .where(eq(documents.workspaceId, workspaceId))
      .orderBy(desc(documents.createdAt))
  }
}
