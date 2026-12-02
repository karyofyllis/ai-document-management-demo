"use client"

import {
  LockSimpleIcon,
  ShareNetworkIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { FileIcon } from "@/features/documents/components/file-icon"
import { ItemActionsMenu } from "@/features/documents/components/item-actions-menu"
import { StatusBadge } from "@/features/documents/components/status-badge"
import {
  TBrowserItem,
  TDocumentRow,
  TFolderItem,
  TItemActions,
  TSelectedItem,
} from "@/features/documents/data/types"
import { cn } from "@/lib/utils"

// Quick actions show on hover or focus; always on touch screens
const QUICK_ACTIONS_CLASS =
  "opacity-0 transition-opacity group-hover/row:opacity-100 group-focus-within/row:opacity-100 group-data-[state=selected]/row:opacity-100 pointer-coarse:opacity-100"

export interface IDocumentsTableProps {
  folders: TFolderItem[]
  documents: TDocumentRow[]
  selected: TSelectedItem | null
  actions: TItemActions
  onSelect: (item: TSelectedItem) => void
}

export function DocumentsTable({
  folders,
  documents,
  selected,
  actions,
  onSelect,
}: IDocumentsTableProps) {
  const router = useRouter()

  const isSelected = (kind: TSelectedItem["kind"], id: string) =>
    selected?.kind === kind && selected.id === id

  const handleRowKeyDown = (
    e: React.KeyboardEvent<HTMLTableRowElement>,
    item: TSelectedItem,
    href?: string
  ) => {
    if (e.target !== e.currentTarget) return

    if (e.key === "Enter" && href) {
      router.push(href)
      return
    }

    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      onSelect(item)
    }
  }

  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="w-full">Name</TableHead>
          <TableHead className="hidden md:table-cell">Uploaded</TableHead>
          <TableHead className="hidden md:table-cell">Size</TableHead>
          <TableHead className="hidden lg:table-cell">Sharing</TableHead>
          <TableHead>
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {folders.map((f) => {
          const item: TBrowserItem = { kind: "folder", folder: f }

          return (
            <TableRow
              key={f.id}
              tabIndex={0}
              data-state={isSelected("folder", f.id) ? "selected" : undefined}
              className="group/row h-12 cursor-default outline-none focus-visible:bg-muted/50 data-[state=selected]:bg-accent"
              onClick={() => onSelect({ kind: "folder", id: f.id })}
              onDoubleClick={() => router.push(f.href)}
              onKeyDown={(e) =>
                handleRowKeyDown(e, { kind: "folder", id: f.id }, f.href)
              }
            >
              <TableCell className="max-w-0">
                <div className="flex items-center gap-3">
                  <FileIcon kind="folder" className="size-6" />
                  <Link
                    href={f.href}
                    className="truncate font-medium hover:text-primary hover:underline"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {f.name}
                  </Link>
                  {!f.canRead && (
                    <span className="hidden truncate text-xs text-muted-foreground sm:inline">
                      Only items shared with you
                    </span>
                  )}
                </div>
              </TableCell>
              <TableCell className="hidden text-muted-foreground md:table-cell">
                —
              </TableCell>
              <TableCell className="hidden text-muted-foreground md:table-cell">
                —
              </TableCell>
              <TableCell className="hidden lg:table-cell">
                <SharingCell isRestricted={f.isRestricted} />
              </TableCell>
              <TableCell>
                <div className="flex items-center justify-end gap-1">
                  {f.canManage && (
                    <QuickShareButton
                      className={QUICK_ACTIONS_CLASS}
                      label={`Share ${f.name}`}
                      onClick={() =>
                        actions.onShare({
                          kind: "folder",
                          id: f.id,
                          title: f.name,
                        })
                      }
                    />
                  )}
                  <ItemActionsMenu item={item} actions={actions} />
                </div>
              </TableCell>
            </TableRow>
          )
        })}

        {documents.map((d) => {
          const item: TBrowserItem = { kind: "document", document: d }

          return (
            <TableRow
              key={d.id}
              tabIndex={0}
              data-state={isSelected("document", d.id) ? "selected" : undefined}
              className="group/row h-12 cursor-default outline-none focus-visible:bg-muted/50 data-[state=selected]:bg-accent"
              onClick={() => onSelect({ kind: "document", id: d.id })}
              onKeyDown={(e) =>
                handleRowKeyDown(e, { kind: "document", id: d.id })
              }
            >
              <TableCell className="max-w-0">
                <div className="flex items-center gap-3">
                  <FileIcon kind={d.fileKind} className="size-6" />
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate font-medium">{d.title}</span>
                    {d.errorMessage && (
                      <span className="truncate text-xs text-destructive">
                        {d.errorMessage}
                      </span>
                    )}
                  </div>
                  <StatusBadge document={d} />
                </div>
              </TableCell>
              <TableCell className="hidden whitespace-nowrap text-muted-foreground md:table-cell">
                {d.uploadedShortLabel}
              </TableCell>
              <TableCell className="hidden whitespace-nowrap text-muted-foreground tabular-nums md:table-cell">
                {d.sizeLabel}
              </TableCell>
              <TableCell className="hidden lg:table-cell">
                <SharingCell isRestricted={d.isRestricted} />
              </TableCell>
              <TableCell>
                <div className="flex items-center justify-end gap-1">
                  {d.canShare && (
                    <QuickShareButton
                      className={QUICK_ACTIONS_CLASS}
                      label={`Share ${d.title}`}
                      onClick={() =>
                        actions.onShare({
                          kind: "document",
                          id: d.id,
                          title: d.title,
                        })
                      }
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
  label,
  className,
  onClick,
}: {
  label: string
  className?: string
  onClick: () => void
}) {
  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    onClick()
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      className={cn("hidden sm:inline-flex", className)}
      aria-label={label}
      onClick={handleClick}
    >
      <ShareNetworkIcon />
      Share
    </Button>
  )
}
