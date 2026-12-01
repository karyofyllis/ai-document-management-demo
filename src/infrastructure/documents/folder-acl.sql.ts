import { and, eq, inArray, sql } from "drizzle-orm"
import {
  documentPermissions,
  documents,
  folderPermissions,
  folders,
} from "@/db/schema"
import { IDocumentGrant } from "@/domain/documents/entities/document-access.entity"
import { TDocumentVisibility } from "@/domain/documents/entities/document.entity"
import { TDb } from "@/infrastructure/db/client"

export type TTx = Parameters<Parameters<TDb["transaction"]>[0]>[0]

export interface IAcl {
  visibility: TDocumentVisibility
  grants: IDocumentGrant[]
}

// Folder structure and ACL writes in one workspace run one after the other
export const lockWorkspace = async (tx: TTx, workspaceId: string) => {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${workspaceId}))`)
}

export const isUniqueViolation = (error: unknown) => {
  const codeOf = (e: unknown) =>
    e && typeof e === "object" && "code" in e ? e.code : undefined

  return (
    codeOf(error) === "23505" ||
    codeOf((error as { cause?: unknown })?.cause) === "23505"
  )
}

export const folderAclOf = async (
  tx: TTx,
  workspaceId: string,
  folderId: string
): Promise<IAcl | null> => {
  const [folder] = await tx
    .select({ visibility: folders.visibility })
    .from(folders)
    .where(and(eq(folders.workspaceId, workspaceId), eq(folders.id, folderId)))
    .limit(1)
  if (!folder) return null

  const grants = await tx
    .select({
      subjectType: folderPermissions.subjectType,
      subjectId: folderPermissions.subjectId,
      access: folderPermissions.access,
    })
    .from(folderPermissions)
    .where(eq(folderPermissions.folderId, folderId))

  return {
    visibility: folder.visibility,
    grants,
  }
}

export const hasDefaultAcl = (acl: IAcl) =>
  acl.visibility === "workspace" && acl.grants.length === 0

export const replaceFolderAcl = async (
  tx: TTx,
  folderIds: string[],
  acl: IAcl
) => {
  if (folderIds.length === 0) return

  await tx
    .update(folders)
    .set({ visibility: acl.visibility })
    .where(inArray(folders.id, folderIds))
  await tx
    .delete(folderPermissions)
    .where(inArray(folderPermissions.folderId, folderIds))

  if (acl.grants.length === 0) return

  await tx
    .insert(folderPermissions)
    .values(
      folderIds.flatMap((folderId) =>
        acl.grants.map((g) => ({ ...g, folderId }))
      )
    )
}

export const replaceDocumentAcl = async (
  tx: TTx,
  documentIds: string[],
  acl: IAcl
) => {
  if (documentIds.length === 0) return

  await tx
    .update(documents)
    .set({ visibility: acl.visibility })
    .where(inArray(documents.id, documentIds))
  await tx
    .delete(documentPermissions)
    .where(inArray(documentPermissions.documentId, documentIds))

  if (acl.grants.length === 0) return

  await tx
    .insert(documentPermissions)
    .values(
      documentIds.flatMap((documentId) =>
        acl.grants.map((g) => ({ ...g, documentId }))
      )
    )
}

// Copies the source folder's ACL to every inheriting folder below it and to
// the inheriting documents in all of them. Every inheriting descendant shares
// the source's ACL, so one source is enough
export const propagateFolderAcl = async (
  tx: TTx,
  workspaceId: string,
  sourceId: string
) => {
  const acl = await folderAclOf(tx, workspaceId, sourceId)
  if (!acl) return

  const tree = await tx.execute<{ id: string }>(sql`
    with recursive tree as (
      select ${folders.id} as id from ${folders}
      where ${folders.id} = ${sourceId} and ${folders.workspaceId} = ${workspaceId}
      union
      select f.id from ${folders} f
      join tree on f.parent_id = tree.id
      where f.inherits_acl
    )
    select id from tree
  `)
  const treeIds = tree.rows.map((r) => r.id)

  await replaceFolderAcl(
    tx,
    treeIds.filter((id) => id !== sourceId),
    acl
  )

  const inheriting = await tx
    .select({ id: documents.id })
    .from(documents)
    .where(
      and(
        eq(documents.workspaceId, workspaceId),
        inArray(documents.folderId, treeIds),
        eq(documents.inheritsAcl, true)
      )
    )

  await replaceDocumentAcl(
    tx,
    inheriting.map((d) => d.id),
    acl
  )
}
