"use client"

import {
  CaretDownIcon,
  CaretUpIcon,
  LockSimpleIcon,
  ShareNetworkIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react"
import { SortingState } from "@tanstack/react-table"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ItemActionsMenu } from "@/features/documents/components/item-actions-menu"
import { ItemPreview } from "@/features/documents/components/item-preview"
import { StatusBadge } from "@/features/documents/components/status-badge"
import {
  TItemActions,
  TSelectedItem,
  TShareTarget,
} from "@/features/documents/data/types"
import {
  TBrowserRow,
  TSortColumn,
} from "@/features/documents/hooks/use-sorted-items"
import { cn } from "@/lib/utils"

// Quick actions show on hover or focus; always on touch screens
const QUICK_ACTIONS_CLASS =
  "opacity-0 transition-opacity group-hover/row:opacity-100 group-focus-within/row:opacity-100 group-data-[state=selected]/row:opacity-100 pointer-coarse:opacity-100"

export interface IDocumentsTableProps {
  rows: TBrowserRow[]
  selected: TSelectedItem | null
  sorting: SortingState
  actions: TItemActions
  onSortingChange: (sorting: SortingState) => void
  onSelect: (item: TSelectedItem) => void
  onOpen: (row: TBrowserRow) => void
}

export function DocumentsTable({
  rows,
  selected,
  sorting,
  actions,
  onSortingChange,
  onSelect,
  onOpen,
}: IDocumentsTableProps) {
  const handleTitleClick = (e: React.MouseEvent, row: TBrowserRow) => {
    e.stopPropagation()
    onOpen(row)
  }

  const handleRowKeyDown = (
    e: React.KeyboardEvent<HTMLTableRowElement>,
    row: TBrowserRow
  ) => {
    if (e.target !== e.currentTarget) return

    if (e.key === "Enter") {
      onOpen(row)
      return
    }

    if (e.key === " ") {
      e.preventDefault()
      onSelect(toSelected(row))
    }
  }

  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead
            className="w-full pl-2"
            aria-sort={ariaSortOf(sorting, "name")}
          >
            <SortButton
              column="name"
              label="Name"
              sorting={sorting}
              onSortingChange={onSortingChange}
            />
          </TableHead>
          <TableHead
            className="hidden md:table-cell"
            aria-sort={ariaSortOf(sorting, "uploadedAt")}
          >
            <SortButton
              column="uploadedAt"
              label="Uploaded"
              sorting={sorting}
              onSortingChange={onSortingChange}
            />
          </TableHead>
          <TableHead
            className="hidden md:table-cell"
            aria-sort={ariaSortOf(sorting, "sizeBytes")}
          >
            <SortButton
              column="sizeBytes"
              label="Size"
              sorting={sorting}
              onSortingChange={onSortingChange}
            />
          </TableHead>
          <TableHead className="hidden lg:table-cell">Sharing</TableHead>
          <TableHead>
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => {
          const { item } = row
          const isSelected =
            selected?.kind === item.kind &&
            `${item.kind}:${selected.id}` === row.id

          return (
            <TableRow
              key={row.id}
              tabIndex={0}
              data-state={isSelected ? "selected" : undefined}
              className="group/row h-14 cursor-default outline-none focus-visible:bg-muted/60"
              onClick={() => onSelect(toSelected(row))}
              onDoubleClick={() => onOpen(row)}
              onKeyDown={(e) => handleRowKeyDown(e, row)}
            >
              <TableCell className="max-w-0 pl-2">
                <div className="flex items-center gap-3">
                  <ItemPreview item={item} variant="row" />
                  {item.kind === "folder" && (
                    <div className="flex min-w-0 flex-col">
                      <Link
                        href={item.folder.href}
                        className="truncate font-medium hover:text-primary hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {item.folder.name}
                      </Link>
                      {!item.folder.canRead && (
                        <span className="truncate text-xs text-muted-foreground">
                          Only items shared with you
                        </span>
                      )}
                    </div>
                  )}
                  {item.kind === "document" && (
                    <>
                      <div className="flex min-w-0 flex-col">
                        <button
                          type="button"
                          className="truncate text-left font-medium hover:text-primary hover:underline"
                          onClick={(e) => handleTitleClick(e, row)}
                        >
                          {item.document.title}
                        </button>
                        {item.document.errorMessage && (
                          <span className="truncate text-xs text-destructive">
                            {item.document.errorMessage}
                          </span>
                        )}
                        {!item.document.errorMessage && (
                          <span className="truncate text-xs text-muted-foreground md:hidden">
                            {item.document.metaLabel}
                          </span>
                        )}
                      </div>
                      <StatusBadge document={item.document} />
                    </>
                  )}
                </div>
              </TableCell>
              <TableCell className="hidden text-muted-foreground md:table-cell">
                {item.kind === "document" && (
                  <span className="flex flex-col">
                    <span className="text-foreground">
                      {item.document.uploadedShortLabel}
                    </span>
                    <span className="text-xs">
                      by {item.document.uploadedByLabel}
                    </span>
                  </span>
                )}
                {item.kind === "folder" && "—"}
              </TableCell>
              <TableCell className="hidden text-muted-foreground tabular-nums md:table-cell">
                {item.kind === "document" ? item.document.sizeLabel : "—"}
              </TableCell>
              <TableCell className="hidden lg:table-cell">
                <SharingCell
                  isRestricted={
                    item.kind === "folder"
                      ? item.folder.isRestricted
                      : item.document.isRestricted
                  }
                />
              </TableCell>
              <TableCell>
                <div className="flex items-center justify-end gap-1">
                  {canShare(row) && (
                    <QuickShareButton
                      className={QUICK_ACTIONS_CLASS}
                      target={toShareTarget(row)}
                      onShare={actions.onShare}
                    />
                  )}
                  <ItemActionsMenu item={item} actions={actions} />
                </div>
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}

const ariaSortOf = (sorting: SortingState, column: TSortColumn) => {
  const current = sorting[0]
  if (current?.id !== column) return undefined

  return current.desc ? "descending" : "ascending"
}

const toSelected = (row: TBrowserRow): TSelectedItem =>
  row.item.kind === "folder"
    ? { kind: "folder", id: row.item.folder.id }
    : { kind: "document", id: row.item.document.id }

const canShare = (row: TBrowserRow) =>
  row.item.kind === "folder"
    ? row.item.folder.canManage
    : row.item.document.canShare

const toShareTarget = (row: TBrowserRow): TShareTarget =>
  row.item.kind === "folder"
    ? { kind: "folder", id: row.item.folder.id, title: row.item.folder.name }
    : {
        kind: "document",
        id: row.item.document.id,
        title: row.item.document.title,
      }

function SortButton({
  column,
  label,
  sorting,
  onSortingChange,
}: {
  column: TSortColumn
  label: string
  sorting: SortingState
  onSortingChange: (sorting: SortingState) => void
}) {
  const current = sorting[0]
  const isActive = current?.id === column

  const handleClick = () => {
    onSortingChange([{ id: column, desc: isActive ? !current.desc : false }])
  }

  return (
    <button
      type="button"
      className={cn(
        "inline-flex items-center gap-1 rounded uppercase hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        isActive && "text-foreground"
      )}
      onClick={handleClick}
    >
      {label}
      {isActive && !current.desc && <CaretUpIcon className="size-3.5" />}
      {isActive && current.desc && <CaretDownIcon className="size-3.5" />}
    </button>
  )
}

function SharingCell({ isRestricted }: { isRestricted: boolean }) {
  return (
    <span className="flex items-center gap-1.5 text-sm whitespace-nowrap text-muted-foreground">
      {isRestricted && <LockSimpleIcon className="size-4" />}
      {!isRestricted && <UsersThreeIcon className="size-4" />}
      {isRestricted ? "Restricted" : "Workspace"}
    </span>
  )
}

function QuickShareButton({
  target,
  className,
  onShare,
}: {
  target: TShareTarget
  className?: string
  onShare: (target: TShareTarget) => void
}) {
  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    onShare(target)
  }

  return (
    <Button
      variant="outline"
      size="sm"
      className={cn("hidden sm:inline-flex", className)}
      aria-label={`Share ${target.title}`}
      onClick={handleClick}
    >
      <ShareNetworkIcon />
      Share
    </Button>
  )
}
