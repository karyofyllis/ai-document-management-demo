import { TSelectedItem } from "@/ui/documents/data/types"
import { TBrowserRow } from "@/ui/documents/hooks/use-sorted-items"

export const toSelected = (row: TBrowserRow): TSelectedItem =>
  row.item.kind === "folder"
    ? { kind: "folder", id: row.item.folder.id }
    : { kind: "document", id: row.item.document.id }

export const isRowSelected = (
  row: TBrowserRow,
  selected: TSelectedItem | null
) => !!selected && `${selected.kind}:${selected.id}` === row.id

// Enter opens, Space selects: shared by list rows and grid tiles
export const handleItemKeyDown = (
  e: React.KeyboardEvent,
  row: TBrowserRow,
  onOpen: (row: TBrowserRow) => void,
  onSelect: (item: TSelectedItem) => void
) => {
  if (e.target !== e.currentTarget) return

  if (e.key === "Enter") {
    e.preventDefault()
    onOpen(row)
    return
  }

  if (e.key === " ") {
    e.preventDefault()
    onSelect(toSelected(row))
  }
}
