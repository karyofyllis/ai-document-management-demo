"use client"

import { FolderPlusIcon } from "@phosphor-icons/react"
import Link from "next/link"
import { Fragment, useState } from "react"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import { DeleteFolderDialog } from "@/features/documents/components/delete-folder-dialog"
import { DocumentDropzone } from "@/features/documents/components/document-dropzone"
import { DocumentsTable } from "@/features/documents/components/documents-table"
import {
  FolderNameDialog,
  TFolderNameMode,
} from "@/features/documents/components/folder-name-dialog"
import { MoveDialog } from "@/features/documents/components/move-dialog"
import { ShareDialog } from "@/features/documents/components/share-dialog"
import {
  TDocumentRow,
  TFolderItem,
  TMoveItem,
  TShareTarget,
} from "@/features/documents/data/types"
import { useFoldersQuery } from "@/features/documents/hooks/use-folders-query"
import { FolderPresenter } from "@/features/documents/lib/folder.presenter"

export interface IDocumentsBrowserProps {
  workspaceId: string
  // null = workspace root
  folderId: string | null
  initialFolders: TFolderItem[]
  initialDocuments: TDocumentRow[]
  // Members and above can add at the root; viewers stay read-only
  canAddToRoot: boolean
  maxBytes: number
}

export function DocumentsBrowser({
  workspaceId,
  folderId,
  initialFolders,
  initialDocuments,
  canAddToRoot,
  maxBytes,
}: IDocumentsBrowserProps) {
  const [shareTarget, setShareTarget] = useState<TShareTarget | null>(null)
  const [moveItem, setMoveItem] = useState<TMoveItem | null>(null)
  const [nameMode, setNameMode] = useState<TFolderNameMode | null>(null)
  const [deletingFolder, setDeletingFolder] = useState<TFolderItem | null>(null)
  const { data: folders } = useFoldersQuery(workspaceId, initialFolders)

  const current = folders.find((f) => f.id === folderId) ?? null
  const canAdd = folderId === null ? canAddToRoot : !!current?.canAdd
  const children = FolderPresenter.childrenOf(folders, folderId)
  const crumbs = FolderPresenter.breadcrumbs(workspaceId, folders, folderId)

  const handleRename = (folder: TFolderItem) => {
    setNameMode({ type: "rename", folderId: folder.id, name: folder.name })
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-2">
          <Breadcrumb>
            <BreadcrumbList>
              {crumbs.map((c, index) => (
                <Fragment key={c.id ?? "root"}>
                  {index > 0 && <BreadcrumbSeparator />}
                  <BreadcrumbItem>
                    {index === crumbs.length - 1 && (
                      <BreadcrumbPage>{c.name}</BreadcrumbPage>
                    )}
                    {index < crumbs.length - 1 && (
                      <BreadcrumbLink render={<Link href={c.href} />}>
                        {c.name}
                      </BreadcrumbLink>
                    )}
                  </BreadcrumbItem>
                </Fragment>
              ))}
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="truncate font-heading text-xl font-semibold">
            {crumbs.at(-1)?.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            Files are stored privately and processed for search.
          </p>
        </div>

        {canAdd && (
          <Button
            variant="outline"
            onClick={() => setNameMode({ type: "create", parentId: folderId })}
          >
            <FolderPlusIcon />
            New folder
          </Button>
        )}
      </div>

      {canAdd && (
        <DocumentDropzone
          workspaceId={workspaceId}
          folderId={folderId}
          maxBytes={maxBytes}
        />
      )}

      <DocumentsTable
        workspaceId={workspaceId}
        folderId={folderId}
        folders={children}
        initialDocuments={initialDocuments}
        canMove={canAddToRoot}
        onShare={setShareTarget}
        onMove={setMoveItem}
        onRename={handleRename}
        onDelete={setDeletingFolder}
      />

      <ShareDialog
        workspaceId={workspaceId}
        target={shareTarget}
        onClose={() => setShareTarget(null)}
      />
      <MoveDialog
        workspaceId={workspaceId}
        item={moveItem}
        folders={folders}
        canAddToRoot={canAddToRoot}
        onClose={() => setMoveItem(null)}
      />
      <FolderNameDialog
        workspaceId={workspaceId}
        mode={nameMode}
        onClose={() => setNameMode(null)}
      />
      <DeleteFolderDialog
        workspaceId={workspaceId}
        folder={deletingFolder}
        onClose={() => setDeletingFolder(null)}
      />
    </div>
  )
}
