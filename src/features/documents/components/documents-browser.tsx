"use client"

import {
  CloudArrowUpIcon,
  FolderPlusIcon,
  ListBulletsIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  SquaresFourIcon,
  UploadSimpleIcon,
} from "@phosphor-icons/react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Fragment, useRef, useState } from "react"
import { toast } from "sonner"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { DeleteFolderDialog } from "@/features/documents/components/delete-folder-dialog"
import { DetailsPanel } from "@/features/documents/components/details-panel"
import { DocumentsGrid } from "@/features/documents/components/documents-grid"
import { DocumentsTable } from "@/features/documents/components/documents-table"
import {
  FolderNameDialog,
  TFolderNameMode,
} from "@/features/documents/components/folder-name-dialog"
import { MoveDialog } from "@/features/documents/components/move-dialog"
import { ShareDialog } from "@/features/documents/components/share-dialog"
import { UploadDropArea } from "@/features/documents/components/upload-drop-area"
import { UploadTray } from "@/features/documents/components/upload-tray"
import {
  TBrowserItem,
  TDocumentRow,
  TFolderItem,
  TItemActions,
  TMoveItem,
  TSelectedItem,
  TShareTarget,
} from "@/features/documents/data/types"
import { useDocumentUploads } from "@/features/documents/hooks/use-document-uploads"
import { useDocumentsQuery } from "@/features/documents/hooks/use-documents-query"
import { useDownloadDocumentMutation } from "@/features/documents/hooks/use-download-document-mutation"
import { useFoldersQuery } from "@/features/documents/hooks/use-folders-query"
import { useViewMode } from "@/features/documents/hooks/use-view-mode"
import { DocumentPresenter } from "@/features/documents/lib/document.presenter"
import { UPLOAD_ACCEPT } from "@/features/documents/lib/file-upload"
import {
  FolderPresenter,
  ROOT_NAME,
} from "@/features/documents/lib/folder.presenter"
import { useMediaQuery } from "@/hooks/use-media-query"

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
  const [selected, setSelected] = useState<TSelectedItem | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const searchParams = useSearchParams()
  const isDesktop = useMediaQuery("(min-width: 1024px)")
  const { viewMode, setViewMode } = useViewMode()
  const { data: folders } = useFoldersQuery(workspaceId, initialFolders)
  const { data: documents, isError } = useDocumentsQuery(
    workspaceId,
    folderId,
    initialDocuments
  )
  const uploads = useDocumentUploads(workspaceId, folderId, maxBytes)
  const downloadMutation = useDownloadDocumentMutation(workspaceId)

  const current = folders.find((f) => f.id === folderId) ?? null
  const canAdd = folderId === null ? canAddToRoot : !!current?.canAdd
  const crumbs = FolderPresenter.breadcrumbs(workspaceId, folders, folderId)
  const folderName = crumbs.at(-1)?.name ?? ROOT_NAME
  const query = (searchParams.get("q") ?? "").trim().toLowerCase()
  const isSearching = query.length > 0
  const downloadingId = downloadMutation.isPending
    ? downloadMutation.variables
    : null

  const children = FolderPresenter.childrenOf(folders, folderId)
  const visibleFolders = children.filter((f) =>
    f.name.toLowerCase().includes(query)
  )
  const visibleDocuments = documents.filter((d) =>
    d.title.toLowerCase().includes(query)
  )
  const isEmpty = children.length === 0 && documents.length === 0
  const hasNoMatches =
    !isEmpty && visibleFolders.length === 0 && visibleDocuments.length === 0
  const summaryLabel = FolderPresenter.summaryLabel(
    children.length,
    documents.length
  )

  // A selection that was deleted or moved away simply disappears
  const selectedItem = toBrowserItem(selected, children, documents)

  const handleDownload = (documentId: string) => {
    downloadMutation.mutate(documentId, {
      onError: (error) => {
        toast.error(error.message)
      },
    })
  }

  const handleRename = (folder: TFolderItem) => {
    setNameMode({ type: "rename", folderId: folder.id, name: folder.name })
  }

  const handleNewFolder = () => {
    setNameMode({ type: "create", parentId: folderId })
  }

  const handleUploadClick = () => {
    inputRef.current?.click()
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    uploads.handleFiles(Array.from(e.target.files ?? []))
    e.target.value = ""
  }

  const handleViewModeChange = (value: string[]) => {
    if (value[0] === "list" || value[0] === "grid") setViewMode(value[0])
  }

  const actions: TItemActions = {
    canMove: canAddToRoot,
    downloadingId,
    onDownload: handleDownload,
    onShare: setShareTarget,
    onMove: setMoveItem,
    onRename: handleRename,
    onDelete: setDeletingFolder,
  }

  return (
    <div className="flex gap-6">
      <div className="flex min-w-0 flex-1 flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            {crumbs.length > 1 && (
              <Breadcrumb>
                <BreadcrumbList>
                  {crumbs.slice(0, -1).map((c, index) => (
                    <Fragment key={c.id ?? "root"}>
                      {index > 0 && <BreadcrumbSeparator />}
                      <BreadcrumbItem>
                        <BreadcrumbLink render={<Link href={c.href} />}>
                          {c.name}
                        </BreadcrumbLink>
                      </BreadcrumbItem>
                    </Fragment>
                  ))}
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <BreadcrumbPage className="sr-only">
                      {folderName}
                    </BreadcrumbPage>
                  </BreadcrumbItem>
                </BreadcrumbList>
              </Breadcrumb>
            )}
            <h1 className="truncate text-2xl font-semibold tracking-tight">
              {folderName}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <ToggleGroup
              variant="outline"
              size="sm"
              spacing={0}
              value={[viewMode]}
              onValueChange={handleViewModeChange}
              aria-label="View"
            >
              <ToggleGroupItem value="list" aria-label="List view">
                <ListBulletsIcon />
              </ToggleGroupItem>
              <ToggleGroupItem value="grid" aria-label="Grid view">
                <SquaresFourIcon />
              </ToggleGroupItem>
            </ToggleGroup>

            {canAdd && (
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button />}>
                  <PlusIcon weight="bold" />
                  New
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-48">
                  <DropdownMenuItem onClick={handleUploadClick}>
                    <UploadSimpleIcon />
                    Upload files
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleNewFolder}>
                    <FolderPlusIcon />
                    New folder
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            <input
              ref={inputRef}
              type="file"
              accept={UPLOAD_ACCEPT}
              multiple
              hidden
              onChange={handleInputChange}
            />
          </div>
        </div>

        {isError && (
          <p className="text-sm text-destructive">
            Could not refresh the list. Showing the last loaded files.
          </p>
        )}

        <UploadDropArea
          enabled={canAdd}
          targetName={folderName}
          className="min-h-80 flex-1"
          onFiles={uploads.handleFiles}
        >
          {isEmpty && (
            <Empty className="h-full border border-dashed">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CloudArrowUpIcon />
                </EmptyMedia>
                <EmptyTitle>This folder is empty</EmptyTitle>
                <EmptyDescription>
                  {canAdd
                    ? `Drop files here or use New. PDF, Word or images, up to ${DocumentPresenter.formatSize(maxBytes)} each.`
                    : "Files and folders shared with you appear here."}
                </EmptyDescription>
              </EmptyHeader>
              {canAdd && (
                <EmptyContent className="flex-row justify-center">
                  <Button onClick={handleUploadClick}>
                    <UploadSimpleIcon />
                    Upload files
                  </Button>
                  <Button variant="outline" onClick={handleNewFolder}>
                    <FolderPlusIcon />
                    New folder
                  </Button>
                </EmptyContent>
              )}
            </Empty>
          )}

          {hasNoMatches && (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <MagnifyingGlassIcon />
                </EmptyMedia>
                <EmptyTitle>No matches in {folderName}</EmptyTitle>
                <EmptyDescription>
                  Search looks at names in this folder only.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}

          {!isEmpty && !hasNoMatches && viewMode === "list" && (
            <DocumentsTable
              folders={visibleFolders}
              documents={visibleDocuments}
              selected={selected}
              actions={actions}
              onSelect={setSelected}
            />
          )}

          {!isEmpty && !hasNoMatches && viewMode === "grid" && (
            <DocumentsGrid
              folders={visibleFolders}
              documents={visibleDocuments}
              selected={selected}
              actions={actions}
              onSelect={setSelected}
            />
          )}

          {isSearching && !hasNoMatches && (
            <p className="mt-3 text-xs text-muted-foreground">
              Showing matches in {folderName} only.
            </p>
          )}
        </UploadDropArea>
      </div>

      <aside
        aria-label="Details"
        className="sticky top-20 hidden h-fit w-80 shrink-0 rounded-xl border bg-card lg:block"
      >
        <DetailsPanel
          item={selectedItem}
          folderName={folderName}
          summaryLabel={summaryLabel}
          actions={actions}
          onClose={() => setSelected(null)}
        />
      </aside>

      <Sheet
        open={!isDesktop && selectedItem !== null}
        onOpenChange={(open) => !open && setSelected(null)}
      >
        <SheetContent className="overflow-y-auto" showCloseButton={false}>
          <SheetTitle className="sr-only">Details</SheetTitle>
          <DetailsPanel
            item={selectedItem}
            folderName={folderName}
            summaryLabel={summaryLabel}
            actions={actions}
            onClose={() => setSelected(null)}
          />
        </SheetContent>
      </Sheet>

      <UploadTray
        items={uploads.items}
        hasFinished={uploads.hasFinished}
        onClearFinished={uploads.handleClearFinished}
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

const toBrowserItem = (
  selected: TSelectedItem | null,
  folders: TFolderItem[],
  documents: TDocumentRow[]
): TBrowserItem | null => {
  if (!selected) return null

  if (selected.kind === "folder") {
    const folder = folders.find((f) => f.id === selected.id)

    return folder ? { kind: "folder", folder } : null
  }

  const document = documents.find((d) => d.id === selected.id)

  return document ? { kind: "document", document } : null
}
