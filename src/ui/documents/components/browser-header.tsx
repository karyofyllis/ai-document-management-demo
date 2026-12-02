"use client"

import {
  CaretRightIcon,
  FolderPlusIcon,
  PlusIcon,
  ShareFatIcon,
  UploadSimpleIcon,
} from "@phosphor-icons/react"
import Link from "next/link"
import { Fragment } from "react"
import { Button } from "@/shared/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu"
import { ItemActionsMenu } from "@/ui/documents/components/item-actions-menu"
import {
  TBreadcrumbItem,
  TFolderItem,
  TItemActions,
} from "@/ui/documents/data/types"

export interface IBrowserHeaderProps {
  crumbs: TBreadcrumbItem[]
  // null = workspace root
  folder: TFolderItem | null
  canAdd: boolean
  actions: TItemActions
  onUpload: () => void
  onNewFolder: () => void
}

// "All files › Contracts" with the folder's actions, like Box
export function BrowserHeader({
  crumbs,
  folder,
  canAdd,
  actions,
  onUpload,
  onNewFolder,
}: IBrowserHeaderProps) {
  const ancestors = crumbs.slice(0, -1)
  const current = crumbs.at(-1)

  const handleShare = () => {
    if (folder) {
      actions.onShare({ kind: "folder", id: folder.id, title: folder.name })
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="flex min-w-0 items-center gap-1.5 text-2xl font-semibold tracking-tight">
        {ancestors.map((c) => (
          <Fragment key={c.id ?? "root"}>
            <Link
              href={c.href}
              className="hidden shrink-0 truncate font-normal text-muted-foreground hover:text-foreground sm:inline"
            >
              {c.name}
            </Link>
            <CaretRightIcon
              aria-hidden
              className="hidden size-5 shrink-0 text-muted-foreground sm:inline"
            />
          </Fragment>
        ))}
        <span className="truncate">{current?.name}</span>
      </h1>

      <div className="flex items-center gap-2">
        {folder?.canManage && (
          <ItemActionsMenu
            item={{ kind: "folder", folder }}
            actions={actions}
            trigger={
              <Button
                variant="outline"
                size="icon-lg"
                aria-label={`More actions for ${folder.name}`}
              />
            }
          />
        )}

        {canAdd && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button variant="outline" size="lg" />}
            >
              New
              <PlusIcon weight="bold" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-52">
              <DropdownMenuItem onClick={onUpload}>
                <UploadSimpleIcon />
                Upload files
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onNewFolder}>
                <FolderPlusIcon />
                New folder
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {folder?.canManage && (
          <Button size="lg" onClick={handleShare}>
            Share
            <ShareFatIcon weight="fill" />
          </Button>
        )}
      </div>
    </div>
  )
}
