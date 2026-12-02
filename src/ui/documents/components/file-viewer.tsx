"use client"

import {
  CaretLeftIcon,
  CaretRightIcon,
  CircleNotchIcon,
  DownloadSimpleIcon,
  FolderSimpleIcon,
  ShareFatIcon,
  XIcon,
} from "@phosphor-icons/react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Fragment, useEffect, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/shared/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/components/ui/empty"
import { DetailsPanel } from "@/ui/documents/components/details-panel"
import { FileIcon } from "@/ui/documents/components/file-icon"
import { ItemActionsMenu } from "@/ui/documents/components/item-actions-menu"
import { MoveDialog } from "@/ui/documents/components/move-dialog"
import { ShareDialog } from "@/ui/documents/components/share-dialog"
import { StatusBadge } from "@/ui/documents/components/status-badge"
import {
  TBreadcrumbItem,
  TDocumentRow,
  TFolderItem,
  TItemActions,
  TMoveItem,
  TShareTarget,
} from "@/ui/documents/data/types"
import { useDownloadDocumentMutation } from "@/ui/documents/hooks/use-download-document-mutation"
import { useFoldersQuery } from "@/ui/documents/hooks/use-folders-query"
import { useInlineUrlQuery } from "@/ui/documents/hooks/use-inline-url-query"

export interface IFileViewerProps {
  workspaceId: string
  document: TDocumentRow
  crumbs: TBreadcrumbItem[]
  initialFolders: TFolderItem[]
  // Members and above; viewers stay read-only
  canMove: boolean
}

export function FileViewer({
  workspaceId,
  document,
  crumbs,
  initialFolders,
  canMove,
}: IFileViewerProps) {
  const router = useRouter()
  const [shareTarget, setShareTarget] = useState<TShareTarget | null>(null)
  const [moveItem, setMoveItem] = useState<TMoveItem | null>(null)
  const [isPanelOpen, setIsPanelOpen] = useState(true)
  const { data: folders } = useFoldersQuery(workspaceId, initialFolders)
  const downloadMutation = useDownloadDocumentMutation(workspaceId)
  const canPreview =
    document.fileKind === "pdf" || document.fileKind === "image"
  const inlineUrlQuery = useInlineUrlQuery(workspaceId, document.id, canPreview)

  const folderHref = crumbs.at(-1)?.href ?? `/w/${workspaceId}`
  const downloadingId = downloadMutation.isPending
    ? downloadMutation.variables
    : null

  const handleDownload = () => {
    downloadMutation.mutate(document.id, {
      onError: (error) => {
        toast.error(error.message)
      },
    })
  }

  // The document comes from the server: reload it after sharing or moving
  const handleRefresh = () => {
    router.refresh()
  }

  const handleShare = () => {
    setShareTarget({ kind: "document", id: document.id, title: document.title })
  }

  const actions: TItemActions = {
    canMove,
    downloadingId,
    onDownload: handleDownload,
    onShare: setShareTarget,
    onMove: setMoveItem,
    onRename: () => undefined,
    onDelete: () => undefined,
  }

  // Esc closes the preview, unless a dialog or menu is open
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return
      if (shareTarget || moveItem) return
      if (window.document.querySelector("[role=menu]")) return

      router.push(folderHref)
    }

    window.addEventListener("keydown", handleKeyDown)

    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [router, folderHref, shareTarget, moveItem])

  return (
    <div className="flex h-svh flex-col bg-background">
      <header className="flex shrink-0 flex-wrap items-center gap-3 border-b bg-card px-3 py-2.5 md:px-4">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close preview"
          render={<Link href={folderHref} />}
        >
          <XIcon />
        </Button>
        <FileIcon kind={document.fileKind} className="size-9" />
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate text-lg font-semibold">{document.title}</h1>
            <StatusBadge document={document} />
          </div>
          <p className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
            <FolderSimpleIcon className="size-3.5 shrink-0" />
            {crumbs.map((c, index) => (
              <Fragment key={c.id ?? "root"}>
                {index > 0 && <span aria-hidden>/</span>}
                <Link href={c.href} className="truncate hover:text-foreground">
                  {c.name}
                </Link>
              </Fragment>
            ))}
            <span className="hidden shrink-0 sm:inline">
              · Uploaded {document.metaLabel}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <ItemActionsMenu
            item={{ kind: "document", document }}
            actions={actions}
            trigger={
              <Button
                variant="outline"
                size="icon-lg"
                aria-label={`More actions for ${document.title}`}
              />
            }
          />
          <Button
            variant="outline"
            size="icon-lg"
            className="hidden sm:inline-flex"
            aria-label="Download"
            disabled={downloadingId === document.id}
            onClick={handleDownload}
          >
            <DownloadSimpleIcon />
          </Button>
          {document.canShare && (
            <Button size="lg" onClick={handleShare}>
              Share
              <ShareFatIcon weight="fill" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="hidden lg:inline-flex"
            aria-label={isPanelOpen ? "Hide details" : "Show details"}
            aria-expanded={isPanelOpen}
            onClick={() => setIsPanelOpen((open) => !open)}
          >
            {isPanelOpen && <CaretRightIcon />}
            {!isPanelOpen && <CaretLeftIcon />}
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <div className="flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-hidden bg-muted/60">
          {canPreview && inlineUrlQuery.isPending && (
            <CircleNotchIcon className="size-6 animate-spin text-muted-foreground" />
          )}
          {canPreview && inlineUrlQuery.isError && (
            <p className="text-sm text-destructive">
              {inlineUrlQuery.error.message}
            </p>
          )}
          {inlineUrlQuery.data && document.fileKind === "pdf" && (
            <iframe
              src={inlineUrlQuery.data}
              title={document.title}
              className="size-full bg-white"
            />
          )}
          {inlineUrlQuery.data && document.fileKind === "image" && (
            // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL
            <img
              src={inlineUrlQuery.data}
              alt={document.title}
              className="max-h-full max-w-full object-contain p-4"
            />
          )}
          {!canPreview && (
            <Empty>
              <EmptyHeader>
                <EmptyMedia>
                  <FileIcon kind={document.fileKind} className="size-16" />
                </EmptyMedia>
                <EmptyTitle>
                  No preview for {document.typeLabel} files
                </EmptyTitle>
                <EmptyDescription>
                  Download the file to open it, or ask questions about it in
                  Ask.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button
                  onClick={handleDownload}
                  disabled={downloadingId === document.id}
                >
                  <DownloadSimpleIcon />
                  Download
                </Button>
              </EmptyContent>
            </Empty>
          )}
        </div>

        {isPanelOpen && (
          <aside
            aria-label="Details"
            className="hidden w-80 shrink-0 overflow-y-auto border-l bg-card lg:block"
          >
            <DetailsPanel
              item={{ kind: "document", document }}
              actions={actions}
              showPreview={false}
              onClose={() => setIsPanelOpen(false)}
            />
          </aside>
        )}
      </div>

      <ShareDialog
        workspaceId={workspaceId}
        target={shareTarget}
        onClose={() => setShareTarget(null)}
        onSaved={handleRefresh}
      />
      <MoveDialog
        workspaceId={workspaceId}
        item={moveItem}
        folders={folders}
        canAddToRoot={canMove}
        onClose={() => setMoveItem(null)}
        onMoved={handleRefresh}
      />
    </div>
  )
}
