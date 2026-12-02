"use client"

import { LockSimpleIcon } from "@phosphor-icons/react"
import { ItemActionsMenu } from "@/ui/documents/components/item-actions-menu"
import { ItemPreview } from "@/ui/documents/components/item-preview"
import { StatusBadge } from "@/ui/documents/components/status-badge"
import { TItemActions, TSelectedItem } from "@/ui/documents/data/types"
import { TBrowserRow } from "@/ui/documents/hooks/use-sorted-items"
import {
  handleItemKeyDown,
  isRowSelected,
  toSelected,
} from "@/ui/documents/lib/browser-row"
import { TTileSize } from "@/ui/documents/hooks/use-view-mode"
import { cn } from "@/shared/lib/utils"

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
            isSelected={isRowSelected(row, selected)}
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
  const isRestricted =
    item.kind === "folder"
      ? item.folder.isRestricted
      : item.document.isRestricted
  const meta =
    item.kind === "folder" ? item.folder.metaLabel : item.document.metaLabel

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    handleItemKeyDown(e, row, onOpen, onSelect)
  }

  // The select button covers the tile and sits beside the actions menu, not
  // around it: a button inside a button is lost to screen readers
  return (
    <div
      data-slot="tile"
      className={cn(
        "group/tile relative flex cursor-default flex-col gap-3 rounded-2xl p-2 transition-all hover:bg-card hover:shadow-lg hover:shadow-black/5",
        isSelected && "bg-accent hover:bg-accent"
      )}
    >
      <button
        type="button"
        aria-pressed={isSelected}
        aria-label={row.name}
        className="absolute inset-0 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => onSelect(toSelected(row))}
        onDoubleClick={() => onOpen(row)}
        onKeyDown={handleKeyDown}
      />
      <div className="pointer-events-none relative">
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
            className="pointer-events-auto bg-background/90 opacity-0 shadow-sm backdrop-blur transition-opacity group-focus-within/tile:opacity-100 group-hover/tile:opacity-100 pointer-coarse:opacity-100"
          />
          {item.kind === "document" && <StatusBadge document={item.document} />}
        </div>
      </div>

      <div className="pointer-events-none flex min-w-0 flex-col items-center gap-0.5 px-1 text-center">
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
