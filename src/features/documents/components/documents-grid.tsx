"use client"

import { LockSimpleIcon } from "@phosphor-icons/react"
import { ItemActionsMenu } from "@/features/documents/components/item-actions-menu"
import { ItemPreview } from "@/features/documents/components/item-preview"
import { StatusBadge } from "@/features/documents/components/status-badge"
import { TItemActions, TSelectedItem } from "@/features/documents/data/types"
import { TBrowserRow } from "@/features/documents/hooks/use-sorted-items"
import { TTileSize } from "@/features/documents/hooks/use-view-mode"
import { cn } from "@/lib/utils"

const TILE_COLUMNS: Record<TTileSize, string> = {
  small: "grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))]",
  medium: "grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]",
  large: "grid-cols-[repeat(auto-fill,minmax(15rem,1fr))]",
}

export interface IDocumentsGridProps {
  rows: TBrowserRow[]
  tileSize: TTileSize
  selected: TSelectedItem | null
  actions: TItemActions
  onSelect: (item: TSelectedItem) => void
  onOpen: (row: TBrowserRow) => void
}

export function DocumentsGrid({
  rows,
  tileSize,
  selected,
  actions,
  onSelect,
  onOpen,
}: IDocumentsGridProps) {
  return (
    <ul className={cn("grid gap-x-4 gap-y-6", TILE_COLUMNS[tileSize])}>
      {rows.map((row) => (
        <li key={row.id}>
          <Tile
            row={row}
            isSelected={
              !!selected && `${selected.kind}:${selected.id}` === row.id
            }
            actions={actions}
            onSelect={onSelect}
            onOpen={onOpen}
          />
        </li>
      ))}
    </ul>
  )
}

interface ITileProps {
  row: TBrowserRow
  isSelected: boolean
  actions: TItemActions
  onSelect: (item: TSelectedItem) => void
  onOpen: (row: TBrowserRow) => void
}

function Tile({ row, isSelected, actions, onSelect, onOpen }: ITileProps) {
  const { item } = row
  const selectedItem: TSelectedItem =
    item.kind === "folder"
      ? { kind: "folder", id: item.folder.id }
      : { kind: "document", id: item.document.id }
  const isRestricted =
    item.kind === "folder"
      ? item.folder.isRestricted
      : item.document.isRestricted
  const meta =
    item.kind === "folder" ? item.folder.metaLabel : item.document.metaLabel

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return

    if (e.key === "Enter") {
      onOpen(row)
      return
    }

    if (e.key === " ") {
      e.preventDefault()
      onSelect(selectedItem)
    }
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={isSelected}
      aria-label={row.name}
      className={cn(
        "group/tile relative flex cursor-default flex-col gap-3 rounded-2xl p-2 transition-all outline-none hover:bg-card hover:shadow-lg hover:shadow-black/5 focus-visible:ring-2 focus-visible:ring-ring",
        isSelected && "bg-accent hover:bg-accent"
      )}
      onClick={() => onSelect(selectedItem)}
      onDoubleClick={() => onOpen(row)}
      onKeyDown={handleKeyDown}
    >
      <div className="relative">
        <ItemPreview
          item={item}
          variant="tile"
          className={cn(
            "aspect-[4/3] w-full rounded-xl border transition-colors",
            isSelected && "border-primary ring-2 ring-primary/30"
          )}
        />
        <div className="absolute right-2 bottom-2 left-2 flex items-end justify-between gap-2">
          <ItemActionsMenu
            item={item}
            actions={actions}
            className="bg-background/90 opacity-0 shadow-sm backdrop-blur transition-opacity group-focus-within/tile:opacity-100 group-hover/tile:opacity-100 pointer-coarse:opacity-100"
          />
          {item.kind === "document" && <StatusBadge document={item.document} />}
        </div>
      </div>

      <div className="flex min-w-0 flex-col items-center gap-0.5 px-1 text-center">
        <span className="flex max-w-full items-center gap-1 text-sm font-medium">
          {isRestricted && (
            <LockSimpleIcon
              aria-label="Restricted"
              className="size-3.5 shrink-0 text-muted-foreground"
            />
          )}
          <span className="truncate" title={row.name}>
            {row.name}
          </span>
        </span>
        <span className="max-w-full truncate text-xs text-muted-foreground">
          {meta}
        </span>
      </div>
    </div>
  )
}
