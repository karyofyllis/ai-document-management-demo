import {
  IDocumentGrant,
  IReadableDocument,
} from "@/domain/documents/entities/document-access.entity"
import { TDocumentStatus } from "@/domain/documents/entities/document.entity"
import {
  isWorkspaceRole,
  TWorkspaceRole,
} from "@/domain/workspaces/entities/member.entity"
import {
  TDocumentRow,
  TFileKind,
  TGrantRow,
  TMoveItem,
  TShareMember,
  TShareOption,
  TStatusBadgeVariant,
} from "@/features/documents/data/types"

const STATUS_LABELS: Record<TDocumentStatus, string> = {
  uploaded: "Uploaded",
  extracting: "Extracting",
  embedding: "Embedding",
  ready: "Ready",
  failed: "Failed",
}

const STATUS_VARIANTS: Record<TDocumentStatus, TStatusBadgeVariant> = {
  uploaded: "outline",
  extracting: "secondary",
  embedding: "secondary",
  ready: "default",
  failed: "destructive",
}

const TYPE_LABELS: Record<string, string> = {
  "application/pdf": "PDF",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "Word",
  "image/png": "PNG",
  "image/jpeg": "JPEG",
  "image/tiff": "TIFF",
  "image/webp": "WebP",
}

const IN_PROGRESS_STATUSES: TDocumentStatus[] = [
  "uploaded",
  "extracting",
  "embedding",
]

const fileKindOf = (mimeType: string): TFileKind => {
  if (mimeType === "application/pdf") return "pdf"
  if (
    mimeType.includes("wordprocessingml") ||
    mimeType === "application/msword"
  )
    return "doc"
  if (mimeType.startsWith("image/")) return "image"
  if (mimeType.startsWith("text/")) return "text"

  return "other"
}

const ROLE_GRANT_LABELS: Record<TWorkspaceRole, string> = {
  owner: "Owners",
  admin: "Admins and above",
  member: "Members and above",
  viewer: "Everyone in the workspace",
}

// Owners and admins already see every document
const SHAREABLE_ROLES: TWorkspaceRole[] = ["member", "viewer"]

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
})

const shortDateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
})

// "Maria Papadopoulou" -> "Maria P."
const shortName = (name: string | null) => {
  if (!name) return "a former member"

  const [first, ...rest] = name.trim().split(/\s+/)
  const last = rest.at(-1)

  return last ? `${first} ${last[0]}.` : first
}

const formatSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export const DocumentPresenter = {
  formatSize,

  toRow: (document: IReadableDocument): TDocumentRow => ({
    id: document.id,
    title: document.title,
    fileKind: fileKindOf(document.mimeType),
    thumbnailUrl: document.thumbnailKey
      ? `/api/workspaces/${document.workspaceId}/documents/${document.id}/thumbnail?v=${document.updatedAt.getTime()}`
      : null,
    typeLabel: TYPE_LABELS[document.mimeType] ?? "File",
    sizeBytes: document.sizeBytes,
    sizeLabel: formatSize(document.sizeBytes),
    pagesLabel:
      document.pageCount === null
        ? null
        : `${document.pageCount} ${document.pageCount === 1 ? "page" : "pages"}`,
    status: document.status,
    statusLabel: STATUS_LABELS[document.status],
    statusVariant: STATUS_VARIANTS[document.status],
    isProcessing: IN_PROGRESS_STATUSES.includes(document.status),
    errorMessage: document.status === "failed" ? document.error : null,
    uploadedAt: document.createdAt.getTime(),
    uploadedLabel: dateFormat.format(document.createdAt),
    uploadedShortLabel: shortDateFormat.format(document.createdAt),
    metaLabel: `${shortDateFormat.format(document.createdAt)} by ${shortName(document.uploadedByName)}`,
    uploadedByLabel: document.uploadedByName ?? "Former member",
    sharingLabel:
      document.visibility === "restricted" ? "Restricted" : "Workspace",
    sharingSourceLabel:
      document.folderId === null
        ? null
        : document.inheritsAcl
          ? "Uses folder sharing"
          : "Custom sharing",
    visibility: document.visibility,
    isRestricted: document.visibility === "restricted",
    inheritsAcl: document.inheritsAcl,
    folderId: document.folderId,
    canShare: document.canManage,
  }),

  toMoveItem: (document: TDocumentRow): TMoveItem => ({
    kind: "document",
    id: document.id,
    title: document.title,
    parentId: document.folderId,
    inheritsAcl: document.inheritsAcl,
  }),

  // UI hint only: UpdateDocumentSharing validates every grant
  toPersonOptions: (
    members: TShareMember[],
    grants: IDocumentGrant[],
    uploadedBy: string
  ): TShareOption[] =>
    members
      .filter(
        (m) =>
          m.userId !== uploadedBy &&
          (m.role === "member" || m.role === "viewer") &&
          !grants.some(
            (g) => g.subjectType === "user" && g.subjectId === m.userId
          )
      )
      .map((m) => ({ value: m.userId, label: `${m.name} (${m.email})` })),

  toRoleOptions: (grants: IDocumentGrant[]): TShareOption[] =>
    SHAREABLE_ROLES.filter(
      (r) => !grants.some((g) => g.subjectType === "role" && g.subjectId === r)
    ).map((r) => ({ value: r, label: ROLE_GRANT_LABELS[r] })),

  toGrantRow: (grant: IDocumentGrant, members: TShareMember[]): TGrantRow => {
    if (grant.subjectType === "role") {
      return {
        label: isWorkspaceRole(grant.subjectId)
          ? ROLE_GRANT_LABELS[grant.subjectId]
          : grant.subjectId,
        description: "Role",
        access: grant.access,
      }
    }

    const member = members.find((m) => m.userId === grant.subjectId)

    return {
      label: member?.name ?? "Former member",
      description: member?.email ?? "No longer in this workspace",
      access: grant.access,
    }
  },
}
