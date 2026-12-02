import {
  IDocument,
  TDocumentVisibility,
} from "@/domain/documents/entities/document.entity"
import {
  hasMinRole,
  IMember,
  TWorkspaceRole,
  WORKSPACE_ROLES,
} from "@/domain/workspaces/entities/member.entity"

export const GRANT_SUBJECT_TYPES = ["user", "role"] as const

export type TGrantSubjectType = (typeof GRANT_SUBJECT_TYPES)[number]

export const GRANT_ACCESS_LEVELS = ["read", "manage"] as const

export type TGrantAccess = (typeof GRANT_ACCESS_LEVELS)[number]

export const MAX_DOCUMENT_GRANTS = 100

export interface IDocumentGrant {
  subjectType: TGrantSubjectType
  // user id or role name, depending on subjectType
  subjectId: string
  access: TGrantAccess
}

// Who is reading: everything an ACL check needs, without another lookup
export interface IReaderScope {
  workspaceId: string
  userId: string
  role: TWorkspaceRole
  // owners and admins read and manage every document
  seesAll: boolean
}

export interface IReadableDocument extends IDocument {
  canManage: boolean
  // null when the uploader's account is gone
  uploadedByName: string | null
}

export const toReaderScope = (member: IMember): IReaderScope => ({
  workspaceId: member.workspaceId,
  userId: member.userId,
  role: member.role,
  seesAll: hasMinRole(member.role, "admin"),
})

// A grant to a role also covers every role above it
export const rolesCoveredBy = (role: TWorkspaceRole): TWorkspaceRole[] =>
  WORKSPACE_ROLES.filter((r) => hasMinRole(role, r))

const grantsFor = (scope: IReaderScope, grants: IDocumentGrant[]) => {
  const roles: string[] = rolesCoveredBy(scope.role)

  return grants.filter(
    (g) =>
      (g.subjectType === "user" && g.subjectId === scope.userId) ||
      (g.subjectType === "role" && roles.includes(g.subjectId))
  )
}

// Anything with an ACL: a document (owner = uploader) or a folder (owner = creator)
export interface IAclSubject {
  workspaceId: string
  visibility: TDocumentVisibility
  ownerId: string
}

export const canReadAcl = (
  scope: IReaderScope,
  subject: IAclSubject,
  grants: IDocumentGrant[]
) => {
  if (subject.workspaceId !== scope.workspaceId) return false
  if (scope.seesAll) return true
  if (subject.visibility === "workspace") return true
  if (subject.ownerId === scope.userId) return true

  return grantsFor(scope, grants).length > 0
}

export const canManageAcl = (
  scope: IReaderScope,
  subject: IAclSubject,
  grants: IDocumentGrant[]
) => {
  if (subject.workspaceId !== scope.workspaceId) return false
  if (scope.seesAll) return true
  if (subject.ownerId === scope.userId) return true

  return grantsFor(scope, grants).some((g) => g.access === "manage")
}

const documentAcl = (document: IDocument): IAclSubject => ({
  workspaceId: document.workspaceId,
  visibility: document.visibility,
  ownerId: document.uploadedBy,
})

export const canReadDocument = (
  scope: IReaderScope,
  document: IDocument,
  grants: IDocumentGrant[]
) => canReadAcl(scope, documentAcl(document), grants)

export const canManageDocument = (
  scope: IReaderScope,
  document: IDocument,
  grants: IDocumentGrant[]
) => canManageAcl(scope, documentAcl(document), grants)
