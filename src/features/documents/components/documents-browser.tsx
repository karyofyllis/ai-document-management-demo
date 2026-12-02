"use client"

import {
  ArrowCircleUpIcon,
  CaretDownIcon,
  FolderOpenIcon,
  FolderPlusIcon,
  UploadSimpleIcon,
} from "@phosphor-icons/react"
import { SortingState } from "@tanstack/react-table"
import { useRouter } from "next/navigation"
import { useRef, useState } from "react"
import { toast } from "sonner"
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
import { BrowserHeader } from "@/features/documents/components/browser-header"
import { BrowserToolbar } from "@/features/documents/components/browser-toolbar"
import { DeleteFolderDialog } from "@/features/documents/components/delete-folder-dialog"
import { DetailsPanel } from "@/features/documents/components/details-panel"
import { DocumentsGrid } from "@/features/documents/components/documents-grid"
import { DocumentsTable } from "@/features/documents/components/documents-table"
import {
  FolderNameDialog,
  TFolderNameMode,
} from "@/features/documents/components/folder-name-dialog"
import { FolderPanel } from "@/features/documents/components/folder-panel"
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
import {
  TBrowserRow,
  useSortedItems,
} from "@/features/documents/hooks/use-sorted-items"
import { useViewMode } from "@/features/documents/hooks/use-view-mode"
import { DocumentPresenter } from "@/features/documents/lib/document.presenter"
import { UPLOAD_ACCEPT } from "@/features/documents/lib/file-upload"
import { FolderPresenter } from "@/features/documents/lib/folder.presenter"
import { useMediaQuery } from "@/hooks/use-media-query"

const DEFAULT_SORTING: SortingState = [{ id: "name", desc: false }]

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
  const router = useRouter()
  const [shareTarget, setShareTarget] = useState<TShareTarget | null>(null)
  const [moveItem, setMoveItem] = useState<TMoveItem | null>(null)
  const [nameMode, setNameMode] = useState<TFolderNameMode | null>(null)
  const [deletingFolder, setDeletingFolder] = useState<TFolderItem | null>(null)
  const [selected, setSelected] = useState<TSelectedItem | null>(null)
  const [sorting, setSorting] = useState<SortingState>(DEFAULT_SORTING)
  const inputRef = useRef<HTMLInputElement>(null)
  const isDesktop = useMediaQuery("(min-width: 1024px)")
  const {
    viewMode,
    setViewMode,
    tileSize,
    setTileSize,
    isPanelOpen,
    setPanelOpen,
  } = useViewMode()
  const { data: folders } = useFoldersQuery(workspaceId, initialFolders)
  const { data: documents, isError } = useDocumentsQuery(
    workspaceId,
    folderId,
    initialDocuments
  )
  const uploads = useDocumentUploads(workspaceId, folderId, maxBytes)
  const downloadMutation = useDownloadDocumentMutation(workspaceId)
  const children = FolderPresenter.childrenOf(folders, folderId)
  const { rows } = useSortedItems(children, documents, sorting)

  const current = folders.find((f) => f.id === folderId) ?? null
  const canAdd = folderId === null ? canAddToRoot : !!current?.canAdd
  const crumbs = FolderPresenter.breadcrumbs(workspaceId, folders, folderId)
  const folderName = crumbs.at(-1)?.name ?? ""
  const isEmpty = rows.length === 0
  const summaryLabel = FolderPresenter.summaryLabel(
    children.length,
    documents.length
  )
  const downloadingId = downloadMutation.isPending
    ? downloadMutation.variables
    : null

  // A selection that was deleted or moved away simply disappears
  const selectedItem = toBrowserItem(selected, children, documents)

  const handleOpenDocument = (documentId: string) => {
    router.push(`/w/${workspaceId}/files/${documentId}`)
  }

  const handleOpen = (row: TBrowserRow) => {
    if (row.item.kind === "folder") {
      router.push(row.item.folder.href)
      return
    }

    handleOpenDocument(row.item.document.id)
  }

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

  const actions: TItemActions = {
    canMove: canAddToRoot,
    downloadingId,
    onOpenDocument: handleOpenDocument,
    onDownload: handleDownload,
    onShare: setShareTarget,
    onMove: setMoveItem,
    onRename: handleRename,
    onDelete: setDeletingFolder,
  }

  return (
    <div className="flex gap-6">
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <BrowserHeader
          crumbs={crumbs}
          folder={current}
          canAdd={canAdd}
          actions={actions}
          onUpload={handleUploadClick}
          onNewFolder={handleNewFolder}
        />
        <input
          ref={inputRef}
          type="file"
          accept={UPLOAD_ACCEPT}
          multiple
          hidden
          onChange={handleInputChange}
        />

        {!isEmpty && (
          <BrowserToolbar
            sorting={sorting}
            viewMode={viewMode}
            tileSize={tileSize}
            isPanelOpen={isPanelOpen}
            onSortingChange={setSorting}
            onViewModeChange={setViewMode}
            onTileSizeChange={setTileSize}
            onPanelOpenChange={setPanelOpen}
          />
        )}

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
            <Empty className="h-full min-h-[28rem] rounded-2xl border-2 border-dashed border-primary/40 bg-accent/50">
              <EmptyHeader>
                <EmptyMedia className="relative mb-2">
                  <FolderOpenIcon
                    weight="duotone"
                    className="size-20 text-primary"
                    aria-hidden
                  />
                  <ArrowCircleUpIcon
                    weight="fill"
                    className="absolute -right-1 bottom-0 size-8 rounded-full bg-background text-primary"
                    aria-hidden
                  />
                </EmptyMedia>
                <EmptyTitle className="text-base">
                  {canAdd
                    ? "Get started by adding your first file"
                    : "Nothing here yet"}
                </EmptyTitle>
                <EmptyDescription>
                  {canAdd
                    ? `Drop files anywhere here, or upload them. PDF, Word or images, up to ${DocumentPresenter.formatSize(maxBytes)} each.`
                    : "Files and folders shared with you appear here."}
                </EmptyDescription>
              </EmptyHeader>
              {canAdd && (
                <EmptyContent>
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={<Button variant="outline" size="lg" />}
                    >
                      Upload
                      <CaretDownIcon />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="min-w-52">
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
                </EmptyContent>
              )}
            </Empty>
          )}

          {!isEmpty && viewMode === "list" && (
            <DocumentsTable
              rows={rows}
              selected={selected}
              sorting={sorting}
              actions={actions}
              onSortingChange={setSorting}
              onSelect={setSelected}
              onOpen={handleOpen}
            />
          )}

          {!isEmpty && viewMode === "grid" && (
            <DocumentsGrid
              rows={rows}
              tileSize={tileSize}
              selected={selected}
              actions={actions}
              onSelect={setSelected}
              onOpen={handleOpen}
            />
          )}
        </UploadDropArea>
      </div>

      {isPanelOpen && (
        <aside
          aria-label="Details"
          className="sticky top-20 hidden h-fit w-80 shrink-0 overflow-hidden rounded-2xl border bg-card shadow-sm lg:block"
        >
          {selectedItem && (
            <DetailsPanel
              item={selectedItem}
              actions={actions}
              onClose={() => setSelected(null)}
            />
          )}
          {!selectedItem && (
            <FolderPanel
              folder={current}
              summaryLabel={summaryLabel}
              actions={actions}
            />
          )}
        </aside>
      )}

      <Sheet
        open={!isDesktop && selectedItem !== null}
        onOpenChange={(open) => !open && setSelected(null)}
      >
        <SheetContent className="overflow-y-auto" showCloseButton={false}>
          <SheetTitle className="sr-only">Details</SheetTitle>
          {selectedItem && (
            <DetailsPanel
              item={selectedItem}
              actions={actions}
              onClose={() => setSelected(null)}
            />
          )}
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
