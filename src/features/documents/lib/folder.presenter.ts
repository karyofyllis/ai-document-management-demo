import { IVisibleFolder } from "@/domain/documents/entities/folder.entity"
import {
  TBreadcrumbItem,
  TFolderItem,
  TMoveItem,
  TMoveTarget,
} from "@/features/documents/data/types"

export const ROOT_NAME = "All files"

const hrefOf = (workspaceId: string, folderId: string | null) =>
  folderId === null
    ? `/w/${workspaceId}`
    : `/w/${workspaceId}/folders/${folderId}`

const toItem = (folder: IVisibleFolder): TFolderItem => ({
  id: folder.id,
  parentId: folder.parentId,
  name: folder.name,
  href: hrefOf(folder.workspaceId, folder.id),
  visibility: folder.visibility,
  isRestricted: folder.visibility === "restricted",
  inheritsAcl: folder.inheritsAcl,
  sharingSourceLabel:
    folder.parentId === null
      ? null
      : folder.inheritsAcl
        ? "Uses folder sharing"
        : "Custom sharing",
  metaLabel: folder.canRead ? "Folder" : "Shared items only",
  canRead: folder.canRead,
  canManage: folder.canManage,
  canAdd: folder.canAdd,
})

const toMoveItem = (folder: TFolderItem): TMoveItem => ({
  kind: "folder",
  id: folder.id,
  title: folder.name,
  parentId: folder.parentId,
  inheritsAcl: folder.inheritsAcl,
})

const childrenOf = (folders: TFolderItem[], parentId: string | null) =>
  folders.filter((f) => f.parentId === parentId)

// Root first; stops at a folder the reader cannot see
const breadcrumbs = (
  workspaceId: string,
  folders: TFolderItem[],
  folderId: string | null
): TBreadcrumbItem[] => {
  const path: TBreadcrumbItem[] = []
  let current = folders.find((f) => f.id === folderId)

  while (current) {
    path.unshift({ id: current.id, name: current.name, href: current.href })
    current = folders.find((f) => f.id === current!.parentId)
  }

  return [
    { id: null, name: ROOT_NAME, href: hrefOf(workspaceId, null) },
    ...path,
  ]
}

// The tree in display order. A folder cannot go into itself or below itself
const moveTargets = (
  folders: TFolderItem[],
  options: { canAddToRoot: boolean; movingFolderId?: string }
): TMoveTarget[] => {
  const targets: TMoveTarget[] = [
    { id: null, name: ROOT_NAME, depth: 0, disabled: !options.canAddToRoot },
  ]

  const walk = (
    parentId: string | null,
    depth: number,
    isInsideMoving: boolean
  ) => {
    childrenOf(folders, parentId).forEach((f) => {
      const isMoving = f.id === options.movingFolderId
      const disabled = isInsideMoving || isMoving || !f.canAdd

      targets.push({ id: f.id, name: f.name, depth, disabled })
      walk(f.id, depth + 1, isInsideMoving || isMoving)
    })
  }

  walk(null, 1, false)

  return targets
}

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`

// "2 folders, 5 files"
const summaryLabel = (folderCount: number, fileCount: number) => {
  if (folderCount === 0 && fileCount === 0) return "Empty"

  const parts = [
    folderCount > 0 ? plural(folderCount, "folder", "folders") : null,
    fileCount > 0 ? plural(fileCount, "file", "files") : null,
  ]

  return parts.filter(Boolean).join(", ")
}

export const FolderPresenter = {
  hrefOf,
  summaryLabel,
  toItem,
  toMoveItem,
  childrenOf,
  breadcrumbs,
  moveTargets,
}
