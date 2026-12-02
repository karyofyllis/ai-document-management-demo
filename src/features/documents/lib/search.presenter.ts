import { ISearchResults } from "@/domain/documents/use-cases/search-items.use-case"
import { TSearchResult } from "@/features/documents/data/types"
import { DocumentPresenter } from "@/features/documents/lib/document.presenter"
import {
  FolderPresenter,
  ROOT_NAME,
} from "@/features/documents/lib/folder.presenter"

// "All files / Contracts / 2026" for a folder id; the root for null
const locationOf = (tree: ISearchResults["tree"], folderId: string | null) => {
  const names: string[] = []
  let current = tree.find((f) => f.id === folderId)

  while (current) {
    names.unshift(current.name)
    current = tree.find((f) => f.id === current!.parentId)
  }

  return [ROOT_NAME, ...names].join(" / ")
}

const toResults = (
  workspaceId: string,
  { folders, documents, tree }: ISearchResults
): TSearchResult[] => [
  ...folders.map((f) => ({
    kind: "folder" as const,
    id: f.id,
    name: f.name,
    href: FolderPresenter.hrefOf(workspaceId, f.id),
    fileKind: "folder" as const,
    thumbnailUrl: null,
    locationLabel: locationOf(tree, f.parentId),
    metaLabel: "Folder",
    uploadedAt: null,
    sizeBytes: null,
    sizeLabel: null,
  })),
  ...documents.map((d) => {
    const row = DocumentPresenter.toRow(d)

    return {
      kind: "document" as const,
      id: d.id,
      name: d.title,
      href: `/w/${workspaceId}/files/${d.id}`,
      fileKind: row.fileKind,
      thumbnailUrl: row.thumbnailUrl,
      locationLabel: locationOf(tree, d.folderId),
      metaLabel: row.metaLabel,
      uploadedAt: row.uploadedAt,
      sizeBytes: row.sizeBytes,
      sizeLabel: row.sizeLabel,
    }
  }),
]

export const SearchPresenter = {
  toResults,
}
