"use client"

import { LockSimpleIcon } from "@phosphor-icons/react"
import { useRouter } from "next/navigation"
import { FileIcon } from "@/features/documents/components/file-icon"
import { ItemActionsMenu } from "@/features/documents/components/item-actions-menu"
import { StatusBadge } from "@/features/documents/components/status-badge"
import {
  TDocumentRow,
  TFolderItem,
  TItemActions,
  TSelectedItem,
} from "@/features/documents/data/types"
import { cn } from "@/lib/utils"

export interface IDocumentsGridProps {
  folders: TFolderItem[]
  documents: TDocumentRow[]
  selected: TSelectedItem | null
  actions: TItemActions
  onSelect: (item: TSelectedItem) => void
}

export function DocumentsGrid({
  folders,
  documents,
  selected,
  actions,
  onSelect,
}: IDocumentsGridProps) {
  const router = useRouter()

  const isSelected = (kind: TSelectedItem["kind"], id: string) =>
    selected?.kind === kind && selected.id === id

  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-3">
      {folders.map((f) => (
        <li key={f.id}>
          <Tile
            isSelected={isSelected("folder", f.id)}
            icon={<FileIcon kind="folder" className="size-14" />}
            name={f.name}
            meta={f.canRead ? "Folder" : "Shared items only"}
            isRestricted={f.isRestricted}
            menu={
              <ItemActionsMenu
                item={{ kind: "folder", folder: f }}
                actions={actions}
              />
            }
            onSelect={() => onSelect({ kind: "folder", id: f.id })}
            onOpen={() => router.push(f.href)}
          />
        </li>
      ))}

      {documents.map((d) => (
        <li key={d.id}>
          <Tile
            isSelected={isSelected("document", d.id)}
            icon={<FileIcon kind={d.fileKind} className="size-14" />}
            name={d.title}
            meta={`${d.typeLabel} · ${d.sizeLabel}`}
            isRestricted={d.isRestricted}
            badge={<StatusBadge document={d} />}
            menu={
              <ItemActionsMenu
                item={{ kind: "document", document: d }}
                actions={actions}
              />
            }
            onSelect={() => onSelect({ kind: "document", id: d.id })}
          />
        </li>
      ))}
    </ul>
  )
}

interface ITileProps {
  isSelected: boolean
  icon: React.ReactNode
  name: string
  meta: string
  isRestricted: boolean
  badge?: React.ReactNode
  menu: React.ReactNode
  onSelect: () => void
  onOpen?: () => void
}

function Tile({
  isSelected,
  icon,
  name,
  meta,
  isRestricted,
  badge,
  menu,
  onSelect,
  onOpen,
}: ITileProps) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return

    if (e.key === "Enter" && onOpen) {
      onOpen()
      return
    }

    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      onSelect()
    }
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={isSelected}
      className={cn(
        "group/tile relative flex h-full cursor-default flex-col rounded-xl border bg-card p-3 transition-colors outline-none hover:border-primary/40 hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring",
        isSelected && "border-primary bg-accent hover:bg-accent"
      )}
      onClick={onSelect}
      onDoubleClick={onOpen}
      onKeyDown={handleKeyDown}
    >
      <div className="absolute top-1.5 right-1.5 opacity-0 transition-opacity group-focus-within/tile:opacity-100 group-hover/tile:opacity-100 pointer-coarse:opacity-100">
        {menu}
      </div>

      <div className="flex h-24 items-center justify-center">{icon}</div>

      <div className="flex min-w-0 flex-col gap-1">
        <span className="truncate text-sm font-medium" title={name}>
          {name}
        </span>
        <span className="flex items-center gap-1 truncate text-xs text-muted-foreground">
          {isRestricted && <LockSimpleIcon className="size-3 shrink-0" />}
          {meta}
        </span>
        {badge}
      </div>
    </div>
  )
}
