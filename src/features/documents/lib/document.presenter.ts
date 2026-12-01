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
  TGrantRow,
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
    typeLabel: TYPE_LABELS[document.mimeType] ?? "File",
    sizeLabel: formatSize(document.sizeBytes),
    status: document.status,
    statusLabel: STATUS_LABELS[document.status],
    statusVariant: STATUS_VARIANTS[document.status],
    errorMessage: document.status === "failed" ? document.error : null,
    uploadedLabel: dateFormat.format(document.createdAt),
    visibility: document.visibility,
    isRestricted: document.visibility === "restricted",
    inheritsAcl: document.inheritsAcl,
    folderId: document.folderId,
    canShare: document.canManage,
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
