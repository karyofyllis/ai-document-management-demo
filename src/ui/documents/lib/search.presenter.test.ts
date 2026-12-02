import { describe, expect, it } from "vitest"
import { IReadableDocument } from "@/domain/documents/entities/document-access.entity"
import { IVisibleFolder } from "@/domain/documents/entities/folder.entity"
import { SearchPresenter } from "@/ui/documents/lib/search.presenter"

const folder = (
  id: string,
  name: string,
  parentId: string | null
): IVisibleFolder => ({
  id,
  workspaceId: "ws-1",
  parentId,
  name,
  createdBy: "alice",
  visibility: "workspace",
  inheritsAcl: true,
  canRead: true,
  canManage: false,
  canAdd: true,
  createdAt: new Date(),
  updatedAt: new Date(),
})

const doc = (id: string, folderId: string | null): IReadableDocument => ({
  id,
  workspaceId: "ws-1",
  uploadedBy: "alice",
  uploadedByName: "Alice Smith",
  title: `${id}.pdf`,
  mimeType: "application/pdf",
  sizeBytes: 2048,
  sha256: "a".repeat(64),
  r2Key: `ws/ws-1/docs/${id}/${id}.pdf`,
  folderId,
  visibility: "workspace",
  inheritsAcl: true,
  status: "ready",
  error: null,
  pageCount: 1,
  thumbnailKey: null,
  canManage: false,
  createdAt: new Date("2026-03-04T10:00:00Z"),
  updatedAt: new Date("2026-03-04T10:00:00Z"),
})

const hr = folder("hr", "HR", null)
const contracts = folder("contracts", "Contracts", "hr")

describe("SearchPresenter.toResults", () => {
  it("lists folders before documents", () => {
    const results = SearchPresenter.toResults("ws-1", {
      folders: [contracts],
      documents: [doc("offer", "contracts")],
      tree: [hr, contracts],
    })

    expect(results.map((r) => [r.kind, r.id])).toEqual([
      ["folder", "contracts"],
      ["document", "offer"],
    ])
  })

  it("maps a folder with its location", () => {
    const [result] = SearchPresenter.toResults("ws-1", {
      folders: [contracts],
      documents: [],
      tree: [hr, contracts],
    })

    expect(result).toEqual({
      kind: "folder",
      id: "contracts",
      name: "Contracts",
      href: "/w/ws-1/folders/contracts",
      fileKind: "folder",
      thumbnailUrl: null,
      locationLabel: "All files / HR",
      metaLabel: "Folder",
      uploadedAt: null,
      sizeBytes: null,
      sizeLabel: null,
    })
  })

  it("maps a document with the full folder path", () => {
    const [result] = SearchPresenter.toResults("ws-1", {
      folders: [],
      documents: [doc("offer", "contracts")],
      tree: [hr, contracts],
    })

    expect(result).toMatchObject({
      kind: "document",
      name: "offer.pdf",
      href: "/w/ws-1/files/offer",
      fileKind: "pdf",
      locationLabel: "All files / HR / Contracts",
      sizeLabel: "2 KB",
      uploadedAt: new Date("2026-03-04T10:00:00Z").getTime(),
    })
  })

  it("places root items and items under hidden folders at the root", () => {
    const results = SearchPresenter.toResults("ws-1", {
      folders: [],
      documents: [doc("root", null), doc("orphan", "hidden")],
      tree: [hr],
    })

    expect(results.map((r) => r.locationLabel)).toEqual([
      "All files",
      "All files",
    ])
  })
})
