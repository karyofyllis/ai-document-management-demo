import { IVisibleFolder } from "@/domain/documents/entities/folder.entity"

export const ROOT_FOLDER_NAME = "All files"

// "Finance / Invoices"; folders the reader cannot see are left out of the path
export const folderPath = (folders: IVisibleFolder[], id: string | null) => {
  if (id === null) return ROOT_FOLDER_NAME

  const byId = new Map(folders.map((f) => [f.id, f]))
  const names: string[] = []
  let current = byId.get(id)

  while (current) {
    names.unshift(current.name)
    current = current.parentId ? byId.get(current.parentId) : undefined
  }

  return names.join(" / ")
}

// True when folderId is ancestorId itself or somewhere below it
export const isInsideFolder = (
  folders: IVisibleFolder[],
  folderId: string | null,
  ancestorId: string
) => {
  const byId = new Map(folders.map((f) => [f.id, f]))
  let current = folderId

  while (current) {
    if (current === ancestorId) return true
    current = byId.get(current)?.parentId ?? null
  }

  return false
}
