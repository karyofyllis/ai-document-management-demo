import { SortingState, useTable } from "@tanstack/react-table"
import { useMemo } from "react"
import {
  createDataTableColumns,
  dataTableFeatures,
} from "@/shared/components/data-table/data-table"
import {
  TBrowserItem,
  TDocumentRow,
  TFolderItem,
} from "@/ui/documents/data/types"

// One sortable row for a folder or a file. Folders have no date or size
export type TBrowserRow = {
  id: string
  name: string
  uploadedAt?: number
  sizeBytes?: number
  item: TBrowserItem
}

export type TSortColumn = "name" | "uploadedAt" | "sizeBytes"

export const SORT_OPTIONS: { id: TSortColumn; label: string }[] = [
  { id: "name", label: "Name" },
  { id: "uploadedAt", label: "Uploaded" },
  { id: "sizeBytes", label: "Size" },
]

const helper = createDataTableColumns<TBrowserRow>()

const columns = helper.columns([
  helper.accessor("name", { sortFn: "alphanumeric" }),
  helper.accessor("uploadedAt", { sortFn: "basic", sortUndefined: "last" }),
  helper.accessor("sizeBytes", { sortFn: "basic", sortUndefined: "last" }),
])

const getRowId = (row: TBrowserRow) => row.id

const toFolderRow = (folder: TFolderItem): TBrowserRow => ({
  id: `folder:${folder.id}`,
  name: folder.name,
  item: { kind: "folder", folder },
})

const toDocumentRow = (document: TDocumentRow): TBrowserRow => ({
  id: `document:${document.id}`,
  name: document.title,
  uploadedAt: document.uploadedAt,
  sizeBytes: document.sizeBytes,
  item: { kind: "document", document },
})

// Folders always come first, like a file manager, so each group is its own table
export const useSortedItems = (
  folders: TFolderItem[],
  documents: TDocumentRow[],
  sorting: SortingState
) => {
  const folderRows = useMemo(() => folders.map(toFolderRow), [folders])
  const documentRows = useMemo(() => documents.map(toDocumentRow), [documents])
  const folderTable = useTable({
    features: dataTableFeatures,
    columns,
    data: folderRows,
    getRowId,
    state: { sorting },
  })
  const documentTable = useTable({
    features: dataTableFeatures,
    columns,
    data: documentRows,
    getRowId,
    state: { sorting },
  })

  const sortedFolders = folderTable.getRowModel().rows.map((r) => r.original)
  const sortedDocuments = documentTable
    .getRowModel()
    .rows.map((r) => r.original)

  return {
    rows: [...sortedFolders, ...sortedDocuments],
  }
}
