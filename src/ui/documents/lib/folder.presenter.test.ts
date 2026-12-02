import { describe, expect, it } from "vitest"
import { IVisibleFolder } from "@/domain/documents/entities/folder.entity"
import { TFolderItem } from "@/ui/documents/data/types"
import { FolderPresenter, ROOT_NAME } from "@/ui/documents/lib/folder.presenter"

const visibleFolder = (
  id: string,
  parentId: string | null,
  overrides?: Partial<IVisibleFolder>
): IVisibleFolder => ({
  id,
  workspaceId: "ws-1",
  parentId,
  name: id.toUpperCase(),
  createdBy: "alice",
  visibility: "workspace",
  inheritsAcl: parentId !== null,
  canRead: true,
  canManage: false,
  canAdd: true,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
})

const item = (
  id: string,
  parentId: string | null,
  overrides?: Partial<IVisibleFolder>
): TFolderItem => FolderPresenter.toItem(visibleFolder(id, parentId, overrides))

// hr > contracts > y2026, finance
const tree = [
  item("hr", null),
  item("contracts", "hr"),
  item("y2026", "contracts"),
  item("finance", null, { canAdd: false }),
]

describe("FolderPresenter.hrefOf", () => {
  it("links the root and a folder", () => {
    expect(FolderPresenter.hrefOf("ws-1", null)).toBe("/w/ws-1")
    expect(FolderPresenter.hrefOf("ws-1", "f-1")).toBe("/w/ws-1/folders/f-1")
  })
})

describe("FolderPresenter.toItem", () => {
  it("maps a readable root folder", () => {
    expect(item("hr", null)).toMatchObject({
      id: "hr",
      name: "HR",
      href: "/w/ws-1/folders/hr",
      isRestricted: false,
      sharingSourceLabel: null,
      metaLabel: "Folder",
    })
  })

  it("describes a subfolder's sharing source", () => {
    expect(item("a", "hr").sharingSourceLabel).toBe("Uses folder sharing")
    expect(
      item("a", "hr", { inheritsAcl: false, visibility: "restricted" })
    ).toMatchObject({
      sharingSourceLabel: "Custom sharing",
      isRestricted: true,
    })
  })

  it("marks a folder the reader only sees on the path", () => {
    expect(item("hr", null, { canRead: false }).metaLabel).toBe(
      "Shared items only"
    )
  })
})

describe("FolderPresenter.toMoveItem", () => {
  it("maps a folder to a move item", () => {
    expect(FolderPresenter.toMoveItem(tree[1])).toEqual({
      kind: "folder",
      id: "contracts",
      title: "CONTRACTS",
      parentId: "hr",
      inheritsAcl: true,
    })
  })
})

describe("FolderPresenter.childrenOf", () => {
  it("returns the direct children only", () => {
    expect(FolderPresenter.childrenOf(tree, null).map((f) => f.id)).toEqual([
      "hr",
      "finance",
    ])
    expect(FolderPresenter.childrenOf(tree, "hr").map((f) => f.id)).toEqual([
      "contracts",
    ])
  })
})

describe("FolderPresenter.breadcrumbs", () => {
  it("returns just the root for the root", () => {
    expect(FolderPresenter.breadcrumbs("ws-1", tree, null)).toEqual([
      { id: null, name: ROOT_NAME, href: "/w/ws-1" },
    ])
  })

  it("walks from the root down to the folder", () => {
    const crumbs = FolderPresenter.breadcrumbs("ws-1", tree, "y2026")

    expect(crumbs.map((c) => c.id)).toEqual([null, "hr", "contracts", "y2026"])
    expect(crumbs.at(-1)?.href).toBe("/w/ws-1/folders/y2026")
  })

  it("stops at a folder the reader cannot see", () => {
    const partial = tree.filter((f) => f.id !== "hr")

    expect(
      FolderPresenter.breadcrumbs("ws-1", partial, "y2026").map((c) => c.id)
    ).toEqual([null, "contracts", "y2026"])
  })
})

describe("FolderPresenter.moveTargets", () => {
  it("lists the tree depth first with the root on top", () => {
    const targets = FolderPresenter.moveTargets(tree, { canAddToRoot: true })

    expect(targets.map((t) => [t.id, t.depth, t.disabled])).toEqual([
      [null, 0, false],
      ["hr", 1, false],
      ["contracts", 2, false],
      ["y2026", 3, false],
      ["finance", 1, true],
    ])
  })

  it("disables the root when the reader cannot add there", () => {
    const [root] = FolderPresenter.moveTargets(tree, { canAddToRoot: false })

    expect(root.disabled).toBe(true)
  })

  it("disables the moving folder and everything below it", () => {
    const targets = FolderPresenter.moveTargets(tree, {
      canAddToRoot: true,
      movingFolderId: "contracts",
    })
    const disabled = targets.filter((t) => t.disabled).map((t) => t.id)

    expect(disabled).toEqual(["contracts", "y2026", "finance"])
  })
})

describe("FolderPresenter.summaryLabel", () => {
  it.each([
    [0, 0, "Empty"],
    [1, 0, "1 folder"],
    [0, 1, "1 file"],
    [2, 5, "2 folders, 5 files"],
  ])("%i folders and %i files is %s", (folders, files, label) => {
    expect(FolderPresenter.summaryLabel(folders, files)).toBe(label)
  })
})
