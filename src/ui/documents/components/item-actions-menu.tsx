"use client"

import {
  ArrowsOutCardinalIcon,
  DotsThreeIcon,
  DownloadSimpleIcon,
  EyeIcon,
  FolderOpenIcon,
  PencilSimpleIcon,
  ShareNetworkIcon,
  TrashIcon,
} from "@phosphor-icons/react"
import Link from "next/link"
import { Button } from "@/shared/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu"
import {
  TBrowserItem,
  TDocumentRow,
  TFolderItem,
  TItemActions,
} from "@/ui/documents/data/types"
import { DocumentPresenter } from "@/ui/documents/lib/document.presenter"
import { FolderPresenter } from "@/ui/documents/lib/folder.presenter"
import { canMoveDocument } from "@/ui/documents/lib/item-actions"

export interface IItemActionsMenuProps {
  item: TBrowserItem
  actions: TItemActions
  className?: string
  // A custom trigger button (no children); defaults to a small ghost button
  trigger?: React.ReactElement
}

export function ItemActionsMenu({
  item,
  actions,
  className,
  trigger,
}: IItemActionsMenuProps) {
  const name = item.kind === "folder" ? item.folder.name : item.document.title

  if (item.kind === "folder" && !item.folder.canManage) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          trigger ?? (
            <Button
              variant="ghost"
              size="icon-sm"
              className={className}
              aria-label={`Actions for ${name}`}
              onClick={(e) => e.stopPropagation()}
            />
          )
        }
      >
        <DotsThreeIcon weight="bold" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        {item.kind === "folder" && (
          <FolderItems folder={item.folder} actions={actions} />
        )}
        {item.kind === "document" && (
          <DocumentItems document={item.document} actions={actions} />
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function FolderItems({
  folder,
  actions,
}: {
  folder: TFolderItem
  actions: TItemActions
}) {
  return (
    <>
      <DropdownMenuItem render={<Link href={folder.href} />}>
        <FolderOpenIcon />
        Open
      </DropdownMenuItem>
      <DropdownMenuItem
        onClick={() =>
          actions.onShare({ kind: "folder", id: folder.id, title: folder.name })
        }
      >
        <ShareNetworkIcon />
        Share
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem onClick={() => actions.onRename(folder)}>
        <PencilSimpleIcon />
        Rename
      </DropdownMenuItem>
      <DropdownMenuItem
        onClick={() => actions.onMove(FolderPresenter.toMoveItem(folder))}
      >
        <ArrowsOutCardinalIcon />
        Move
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem
        variant="destructive"
        onClick={() => actions.onDelete(folder)}
      >
        <TrashIcon />
        Delete
      </DropdownMenuItem>
    </>
  )
}

function DocumentItems({
  document,
  actions,
}: {
  document: TDocumentRow
  actions: TItemActions
}) {
  const canMove = canMoveDocument(document, actions)

  return (
    <>
      {actions.onOpenDocument && (
        <DropdownMenuItem onClick={() => actions.onOpenDocument?.(document.id)}>
          <EyeIcon />
          Preview
        </DropdownMenuItem>
      )}
      <DropdownMenuItem
        disabled={actions.downloadingId === document.id}
        onClick={() => actions.onDownload(document.id)}
      >
        <DownloadSimpleIcon />
        Download
      </DropdownMenuItem>
      {document.canShare && (
        <DropdownMenuItem
          onClick={() =>
            actions.onShare({
              kind: "document",
              id: document.id,
              title: document.title,
            })
          }
        >
          <ShareNetworkIcon />
          Share
        </DropdownMenuItem>
      )}
      {canMove && (
        <>
          <DropdownMenuSeparator />
          {actions.onRenameDocument && (
            <DropdownMenuItem
              onClick={() => actions.onRenameDocument?.(document)}
            >
              <PencilSimpleIcon />
              Rename
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            onClick={() =>
              actions.onMove(DocumentPresenter.toMoveItem(document))
            }
          >
            <ArrowsOutCardinalIcon />
            Move
          </DropdownMenuItem>
        </>
      )}
    </>
  )
}
