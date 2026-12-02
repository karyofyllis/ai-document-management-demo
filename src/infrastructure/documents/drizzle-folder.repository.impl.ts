import { and, eq, exists, inArray, or, sql } from "drizzle-orm"
import { documents, folderPermissions, folders } from "@/db/schema"
import {
  IDocumentGrant,
  IReaderScope,
  rolesCoveredBy,
  TGrantAccess,
} from "@/domain/documents/entities/document-access.entity"
import { TDocumentVisibility } from "@/domain/documents/entities/document.entity"
import {
  FOLDER_MAX_DEPTH,
  IFolder,
} from "@/domain/documents/entities/folder.entity"
import {
  ICreateFolderInput,
  IFolderRepository,
  TVisibleFolderRow,
} from "@/domain/documents/ports/folder.repository"
import { AppError } from "@/domain/shared/app-error"
import { TDb } from "@/infrastructure/db/client"
import { readableWhere } from "@/infrastructure/documents/drizzle-document.repository.impl"
import {
  folderAclOf,
  hasDefaultAcl,
  isUniqueViolation,
  lockWorkspace,
  propagateFolderAcl,
  replaceFolderAcl,
  TTx,
} from "@/infrastructure/documents/folder-acl.sql"
import { inject, injectable } from "@/domain/shared/di"
import { INFRA_TOKENS } from "@/infrastructure/tokens"

const folderColumns = {
  id: folders.id,
  workspaceId: folders.workspaceId,
  parentId: folders.parentId,
  name: folders.name,
  createdBy: folders.createdBy,
  visibility: folders.visibility,
  inheritsAcl: folders.inheritsAcl,
  createdAt: folders.createdAt,
  updatedAt: folders.updatedAt,
}

const nameTaken = () =>
  new AppError("CONFLICT", 409, "A folder with this name exists here")

// A grant on this folder row that applies to the reader
const matchingFolderGrant = (scope: IReaderScope, access?: TGrantAccess) =>
  exists(
    sql`(select 1 from ${folderPermissions} where ${and(
      eq(folderPermissions.folderId, folders.id),
      or(
        and(
          eq(folderPermissions.subjectType, "user"),
          eq(folderPermissions.subjectId, scope.userId)
        ),
        and(
          eq(folderPermissions.subjectType, "role"),
          inArray(folderPermissions.subjectId, rolesCoveredBy(scope.role))
        )
      ),
      access && eq(folderPermissions.access, access)
    )})`
  )

// SQL twin of canReadFolder
const readableFolderWhere = (scope: IReaderScope) =>
  and(
    eq(folders.workspaceId, scope.workspaceId),
    scope.seesAll
      ? undefined
      : or(
          eq(folders.visibility, "workspace"),
          eq(folders.createdBy, scope.userId),
          matchingFolderGrant(scope)
        )
  )

const canReadSelect = (scope: IReaderScope) =>
  scope.seesAll
    ? sql<boolean>`true`
    : sql<boolean>`(${or(
        eq(folders.visibility, "workspace"),
        eq(folders.createdBy, scope.userId),
        matchingFolderGrant(scope)
      )})`

// SQL twin of canManageFolder
const canManageSelect = (scope: IReaderScope) =>
  scope.seesAll
    ? sql<boolean>`true`
    : sql<boolean>`(${or(
        eq(folders.createdBy, scope.userId),
        matchingFolderGrant(scope, "manage")
      )})`

const pathOf = async (db: TDb | TTx, workspaceId: string, id: string) => {
  const result = await db.execute<{ id: string }>(sql`
    with recursive path as (
      select ${folders.id} as id, ${folders.parentId} as parent_id, 0 as depth
      from ${folders}
      where ${folders.id} = ${id} and ${folders.workspaceId} = ${workspaceId}
      union all
      select f.id, f.parent_id, path.depth + 1 from ${folders} f
      join path on f.id = path.parent_id
      where path.depth < 50
    )
    select id from path order by depth
  `)

  return result.rows.map((r) => r.id)
}

const subtreeHeightOf = async (
  db: TDb | TTx,
  workspaceId: string,
  id: string
) => {
  const result = await db.execute<{ height: number }>(sql`
      with recursive tree as (
        select ${folders.id} as id, 0 as depth from ${folders}
        where ${folders.id} = ${id} and ${folders.workspaceId} = ${workspaceId}
        union all
        select f.id, tree.depth + 1 from ${folders} f
        join tree on f.parent_id = tree.id
        where tree.depth < 50
      )
      select coalesce(max(depth), 0)::int as height from tree
    `)

  return result.rows[0]?.height ?? 0
}

const tooDeep = () =>
  new AppError(
    "BAD_REQUEST",
    400,
    `Folders can be ${FOLDER_MAX_DEPTH} levels deep`
  )

@injectable()
export class DrizzleFolderRepository implements IFolderRepository {
  constructor(@inject(INFRA_TOKENS.Db) private readonly db: TDb) {}

  async findById(workspaceId: string, id: string): Promise<IFolder | null> {
    const [row] = await this.db
      .select(folderColumns)
      .from(folders)
      .where(and(eq(folders.workspaceId, workspaceId), eq(folders.id, id)))
      .limit(1)

    return row ?? null
  }

  async findGrants(
    workspaceId: string,
    folderId: string
  ): Promise<IDocumentGrant[]> {
    const acl = await this.db.transaction((tx) =>
      folderAclOf(tx, workspaceId, folderId)
    )

    return acl?.grants ?? []
  }

  // Readable folders, plus every ancestor of a readable folder or document
  async listVisible(scope: IReaderScope): Promise<TVisibleFolderRow[]> {
    const visible = await this.db.execute<{ id: string }>(sql`
      with recursive seeds as (
        select ${folders.id} as id from ${folders}
        where ${readableFolderWhere(scope)}
        union
        select ${documents.folderId} from ${documents}
        where ${readableWhere(scope)} and ${documents.folderId} is not null
      ),
      up as (
        select f.id, f.parent_id from ${folders} f join seeds on f.id = seeds.id
        union
        select p.id, p.parent_id from ${folders} p join up on p.id = up.parent_id
      )
      select id from up
    `)
    const ids = visible.rows.map((r) => r.id)
    if (ids.length === 0) return []

    return await this.db
      .select({
        ...folderColumns,
        canRead: canReadSelect(scope),
        canManage: canManageSelect(scope),
      })
      .from(folders)
      .where(
        and(
          eq(folders.workspaceId, scope.workspaceId),
          inArray(folders.id, ids)
        )
      )
      .orderBy(sql`lower(${folders.name})`)
  }

  async findPath(workspaceId: string, id: string) {
    return await pathOf(this.db, workspaceId, id)
  }

  async subtreeHeight(workspaceId: string, id: string) {
    return await subtreeHeightOf(this.db, workspaceId, id)
  }

  async create(input: ICreateFolderInput) {
    try {
      return await this.db.transaction(async (tx) => {
        await lockWorkspace(tx, input.workspaceId)

        const parentAcl = input.parentId
          ? await folderAclOf(tx, input.workspaceId, input.parentId)
          : null
        if (input.parentId && !parentAcl) {
          throw new AppError("NOT_FOUND", 404, "Folder not found")
        }

        // Checked again under the lock: a concurrent create or move may have deepened the tree
        if (input.parentId) {
          const path = await pathOf(tx, input.workspaceId, input.parentId)
          if (path.length + 1 > FOLDER_MAX_DEPTH) throw tooDeep()
        }

        const [folder] = await tx
          .insert(folders)
          .values({
            ...input,
            visibility: parentAcl?.visibility ?? "workspace",
            inheritsAcl: !!parentAcl,
          })
          .returning(folderColumns)

        if (parentAcl) await replaceFolderAcl(tx, [folder.id], parentAcl)

        return folder
      })
    } catch (error) {
      if (isUniqueViolation(error)) throw nameTaken()

      throw error
    }
  }

  async rename(workspaceId: string, id: string, name: string) {
    try {
      await this.db
        .update(folders)
        .set({ name })
        .where(and(eq(folders.workspaceId, workspaceId), eq(folders.id, id)))
    } catch (error) {
      if (isUniqueViolation(error)) throw nameTaken()

      throw error
    }
  }

  async move(workspaceId: string, id: string, parentId: string | null) {
    try {
      await this.db.transaction(async (tx) => {
        await lockWorkspace(tx, workspaceId)

        // Checked again under the lock: a concurrent move may have changed the tree
        if (parentId) {
          const path = await pathOf(tx, workspaceId, parentId)
          if (path.includes(id)) {
            throw new AppError(
              "BAD_REQUEST",
              400,
              "A folder cannot move into itself"
            )
          }

          const height = await subtreeHeightOf(tx, workspaceId, id)
          if (path.length + 1 + height > FOLDER_MAX_DEPTH) throw tooDeep()
        }

        const [folder] = await tx
          .select({ inheritsAcl: folders.inheritsAcl })
          .from(folders)
          .where(and(eq(folders.workspaceId, workspaceId), eq(folders.id, id)))
          .for("update")
        const ownAcl = await folderAclOf(tx, workspaceId, id)
        const parentAcl = parentId
          ? await folderAclOf(tx, workspaceId, parentId)
          : null
        if (!folder || !ownAcl || (parentId && !parentAcl)) {
          throw new AppError("NOT_FOUND", 404, "Folder not found")
        }

        // Default sharing follows the new parent; custom sharing stays
        const inheritsAcl =
          !!parentAcl && (folder.inheritsAcl || hasDefaultAcl(ownAcl))

        await tx
          .update(folders)
          .set({ parentId, inheritsAcl })
          .where(eq(folders.id, id))

        if (inheritsAcl && parentAcl) {
          await replaceFolderAcl(tx, [id], parentAcl)
          await propagateFolderAcl(tx, workspaceId, id)
        }
      })
    } catch (error) {
      if (isUniqueViolation(error)) throw nameTaken()

      throw error
    }
  }

  async updateSharing(
    workspaceId: string,
    id: string,
    visibility: TDocumentVisibility,
    grants: IDocumentGrant[]
  ) {
    await this.db.transaction(async (tx) => {
      await lockWorkspace(tx, workspaceId)

      const [updated] = await tx
        .update(folders)
        .set({ inheritsAcl: false })
        .where(and(eq(folders.workspaceId, workspaceId), eq(folders.id, id)))
        .returning({ id: folders.id })
      if (!updated) throw new AppError("NOT_FOUND", 404, "Folder not found")

      await replaceFolderAcl(tx, [id], { visibility, grants })
      await propagateFolderAcl(tx, workspaceId, id)
    })
  }

  async resetSharing(workspaceId: string, id: string) {
    await this.db.transaction(async (tx) => {
      await lockWorkspace(tx, workspaceId)

      const [folder] = await tx
        .select({ parentId: folders.parentId })
        .from(folders)
        .where(and(eq(folders.workspaceId, workspaceId), eq(folders.id, id)))
      const parentAcl = folder?.parentId
        ? await folderAclOf(tx, workspaceId, folder.parentId)
        : null
      if (!parentAcl) {
        throw new AppError("BAD_REQUEST", 400, "Nothing to inherit")
      }

      await tx
        .update(folders)
        .set({ inheritsAcl: true })
        .where(eq(folders.id, id))
      await replaceFolderAcl(tx, [id], parentAcl)
      await propagateFolderAcl(tx, workspaceId, id)
    })
  }

  async deleteIfEmpty(workspaceId: string, id: string) {
    return await this.db.transaction(async (tx) => {
      await lockWorkspace(tx, workspaceId)

      const [child] = await tx
        .select({ id: folders.id })
        .from(folders)
        .where(eq(folders.parentId, id))
        .limit(1)
      const [document] = await tx
        .select({ id: documents.id })
        .from(documents)
        .where(eq(documents.folderId, id))
        .limit(1)
      if (child || document) return false

      await tx
        .delete(folders)
        .where(and(eq(folders.workspaceId, workspaceId), eq(folders.id, id)))

      return true
    })
  }
}
