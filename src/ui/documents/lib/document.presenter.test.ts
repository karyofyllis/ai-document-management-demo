import { describe, expect, it } from "vitest"
import {
  IDocumentGrant,
  IReadableDocument,
} from "@/domain/documents/entities/document-access.entity"
import { TShareMember } from "@/ui/documents/data/types"
import { DocumentPresenter } from "@/ui/documents/lib/document.presenter"

const doc = (overrides?: Partial<IReadableDocument>): IReadableDocument => ({
  id: "doc-1",
  workspaceId: "ws-1",
  uploadedBy: "alice",
  uploadedByName: "Maria Papadopoulou",
  title: "Contract.pdf",
  mimeType: "application/pdf",
  sizeBytes: 2048,
  sha256: "a".repeat(64),
  r2Key: "ws/ws-1/docs/doc-1/Contract.pdf",
  folderId: null,
  visibility: "workspace",
  inheritsAcl: false,
  status: "ready",
  error: null,
  pageCount: 3,
  thumbnailKey: null,
  canManage: false,
  createdAt: new Date("2026-03-04T10:00:00Z"),
  updatedAt: new Date("2026-03-04T10:00:00Z"),
  ...overrides,
})

const members: TShareMember[] = [
  { userId: "alice", name: "Alice", email: "alice@x.com", role: "member" },
  { userId: "bob", name: "Bob", email: "bob@x.com", role: "member" },
  { userId: "vera", name: "Vera", email: "vera@x.com", role: "viewer" },
  { userId: "adam", name: "Adam", email: "adam@x.com", role: "admin" },
]

describe("DocumentPresenter.formatSize", () => {
  it.each([
    [0, "0 B"],
    [1023, "1023 B"],
    [1024, "1 KB"],
    [1536, "2 KB"],
    [1024 * 1024, "1.0 MB"],
    [5.25 * 1024 * 1024, "5.3 MB"],
  ])("%i bytes is %s", (bytes, label) => {
    expect(DocumentPresenter.formatSize(bytes)).toBe(label)
  })
})

describe("DocumentPresenter.toRow", () => {
  it("maps a ready pdf", () => {
    const row = DocumentPresenter.toRow(doc())

    expect(row).toMatchObject({
      id: "doc-1",
      fileKind: "pdf",
      typeLabel: "PDF",
      sizeLabel: "2 KB",
      pagesLabel: "3 pages",
      statusLabel: "Ready",
      statusVariant: "default",
      isProcessing: false,
      errorMessage: null,
      thumbnailUrl: null,
      uploadedByLabel: "Maria Papadopoulou",
      sharingLabel: "Workspace",
      sharingSourceLabel: null,
      isRestricted: false,
      canShare: false,
    })
    expect(row.metaLabel).toMatch(/ by Maria P\.$/)
  })

  it("uses the singular for one page and null when unknown", () => {
    expect(DocumentPresenter.toRow(doc({ pageCount: 1 })).pagesLabel).toBe(
      "1 page"
    )
    expect(DocumentPresenter.toRow(doc({ pageCount: null })).pagesLabel).toBe(
      null
    )
  })

  it.each([
    ["application/pdf", "pdf", "PDF"],
    [
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "doc",
      "Word",
    ],
    ["image/png", "image", "PNG"],
    ["text/plain", "text", "File"],
    ["application/zip", "other", "File"],
  ])("maps %s to %s", (mimeType, fileKind, typeLabel) => {
    expect(DocumentPresenter.toRow(doc({ mimeType }))).toMatchObject({
      fileKind,
      typeLabel,
    })
  })

  it.each(["uploaded", "extracting", "embedding"] as const)(
    "marks %s as processing",
    (status) => {
      expect(DocumentPresenter.toRow(doc({ status })).isProcessing).toBe(true)
    }
  )

  it("shows the error only for a failed document", () => {
    const failed = DocumentPresenter.toRow(
      doc({ status: "failed", error: "OCR failed" })
    )
    const stale = DocumentPresenter.toRow(doc({ error: "old error" }))

    expect(failed).toMatchObject({
      errorMessage: "OCR failed",
      statusVariant: "destructive",
    })
    expect(stale.errorMessage).toBeNull()
  })

  it("adds a cache busting thumbnail url", () => {
    const row = DocumentPresenter.toRow(doc({ thumbnailKey: "thumb.webp" }))

    expect(row.thumbnailUrl).toBe(
      `/api/workspaces/ws-1/documents/doc-1/thumbnail?v=${new Date("2026-03-04T10:00:00Z").getTime()}`
    )
  })

  it("names a former member when the uploader is gone", () => {
    const row = DocumentPresenter.toRow(doc({ uploadedByName: null }))

    expect(row.uploadedByLabel).toBe("Former member")
    expect(row.metaLabel).toMatch(/ by a former member$/)
  })

  it("keeps a single name as it is", () => {
    const row = DocumentPresenter.toRow(doc({ uploadedByName: "Cher" }))

    expect(row.metaLabel).toMatch(/ by Cher$/)
  })

  it("describes where the sharing comes from inside a folder", () => {
    const inherited = doc({ folderId: "f-1", inheritsAcl: true })
    const custom = doc({
      folderId: "f-1",
      visibility: "restricted",
      canManage: true,
    })

    expect(DocumentPresenter.toRow(inherited).sharingSourceLabel).toBe(
      "Uses folder sharing"
    )
    expect(DocumentPresenter.toRow(custom)).toMatchObject({
      sharingSourceLabel: "Custom sharing",
      sharingLabel: "Restricted",
      isRestricted: true,
      canShare: true,
    })
  })
})

describe("DocumentPresenter.toMoveItem", () => {
  it("maps a row to a move item", () => {
    const row = DocumentPresenter.toRow(
      doc({ folderId: "f-1", inheritsAcl: true })
    )

    expect(DocumentPresenter.toMoveItem(row)).toEqual({
      kind: "document",
      id: "doc-1",
      title: "Contract.pdf",
      parentId: "f-1",
      inheritsAcl: true,
    })
  })
})

describe("DocumentPresenter share options", () => {
  it("offers members and viewers who are not the uploader or already shared", () => {
    const grants: IDocumentGrant[] = [
      { subjectType: "user", subjectId: "bob", access: "read" },
    ]

    expect(DocumentPresenter.toPersonOptions(members, grants, "alice")).toEqual(
      [{ value: "vera", label: "Vera (vera@x.com)" }]
    )
  })

  it("offers only the roles that are not granted yet", () => {
    const grants: IDocumentGrant[] = [
      { subjectType: "role", subjectId: "viewer", access: "read" },
    ]

    expect(DocumentPresenter.toRoleOptions([])).toEqual([
      { value: "member", label: "Members and above" },
      { value: "viewer", label: "Everyone in the workspace" },
    ])
    expect(DocumentPresenter.toRoleOptions(grants)).toEqual([
      { value: "member", label: "Members and above" },
    ])
  })
})

describe("DocumentPresenter.toGrantRow", () => {
  it("labels a role grant", () => {
    const row = DocumentPresenter.toGrantRow(
      { subjectType: "role", subjectId: "admin", access: "manage" },
      members
    )

    expect(row).toEqual({
      label: "Admins and above",
      description: "Role",
      access: "manage",
    })
  })

  it("shows an unknown role id as it is", () => {
    const row = DocumentPresenter.toGrantRow(
      { subjectType: "role", subjectId: "legacy", access: "read" },
      members
    )

    expect(row.label).toBe("legacy")
  })

  it("labels a user grant with the member's name and email", () => {
    const row = DocumentPresenter.toGrantRow(
      { subjectType: "user", subjectId: "bob", access: "read" },
      members
    )

    expect(row).toEqual({
      label: "Bob",
      description: "bob@x.com",
      access: "read",
    })
  })

  it("labels a grant for someone who left", () => {
    const row = DocumentPresenter.toGrantRow(
      { subjectType: "user", subjectId: "gone", access: "read" },
      members
    )

    expect(row).toEqual({
      label: "Former member",
      description: "No longer in this workspace",
      access: "read",
    })
  })
})
