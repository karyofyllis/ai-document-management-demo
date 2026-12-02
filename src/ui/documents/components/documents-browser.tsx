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
import { Button } from "@/shared/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/components/ui/empty"
import { Sheet, SheetContent, SheetTitle } from "@/shared/components/ui/sheet"
import { BrowserHeader } from "@/ui/documents/components/browser-header"
import { BrowserToolbar } from "@/ui/documents/components/browser-toolbar"
import { DeleteFolderDialog } from "@/ui/documents/components/delete-folder-dialog"
import { DetailsPanel } from "@/ui/documents/components/details-panel"
import { DocumentsGrid } from "@/ui/documents/components/documents-grid"
import { DocumentsTable } from "@/ui/documents/components/documents-table"
import {
  FolderNameDialog,
  TFolderNameMode,
} from "@/ui/documents/components/folder-name-dialog"
import { FolderPanel } from "@/ui/documents/components/folder-panel"
import { MoveDialog } from "@/ui/documents/components/move-dialog"
import { RenameDocumentDialog } from "@/ui/documents/components/rename-document-dialog"
import { ShareDialog } from "@/ui/documents/components/share-dialog"
import { UploadDropArea } from "@/ui/documents/components/upload-drop-area"
import { useUploads } from "@/ui/documents/components/uploads-provider"
import {
  TBrowserItem,
  TDocumentRow,
  TFolderItem,
  TItemActions,
  TMoveItem,
  TSelectedItem,
  TShareTarget,
} from "@/ui/documents/data/types"
import { useDocumentsQuery } from "@/ui/documents/hooks/use-documents-query"
import { useDownloadDocument } from "@/ui/documents/hooks/use-download-document"
import { useFoldersQuery } from "@/ui/documents/hooks/use-folders-query"
import {
  TBrowserRow,
  useSortedItems,
} from "@/ui/documents/hooks/use-sorted-items"
import { useViewMode } from "@/ui/documents/hooks/use-view-mode"
import { DocumentPresenter } from "@/ui/documents/lib/document.presenter"
import { UPLOAD_ACCEPT } from "@/ui/documents/lib/file-upload"
import { FolderPresenter } from "@/ui/documents/lib/folder.presenter"
import { useMediaQuery } from "@/shared/hooks/use-media-query"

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
  const [renamingDocument, setRenamingDocument] = useState<TDocumentRow | null>(
    null
  )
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
  const uploads = useUploads()
  const { downloadingId, handleDownload } = useDownloadDocument(workspaceId)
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

  // Deleted the folder on screen: its page is gone, go up to the parent
  const handleFolderDeleted = (folder: TFolderItem) => {
    if (folder.id !== folderId) return

    router.replace(crumbs.at(-2)?.href ?? `/w/${workspaceId}`)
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

  const handleFiles = (files: File[]) => {
    uploads.handleFiles(files, { workspaceId, folderId, maxBytes })
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleFiles(Array.from(e.target.files ?? []))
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
    onRenameDocument: setRenamingDocument,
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
          onFiles={handleFiles}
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
      <RenameDocumentDialog
        workspaceId={workspaceId}
        document={renamingDocument}
        onClose={() => setRenamingDocument(null)}
      />
      <DeleteFolderDialog
        workspaceId={workspaceId}
        folder={deletingFolder}
        onClose={() => setDeletingFolder(null)}
        onDeleted={handleFolderDeleted}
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
