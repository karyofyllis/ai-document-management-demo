"use client"

import {
  ArrowsOutCardinalIcon,
  DownloadSimpleIcon,
  EyeIcon,
  FileTextIcon,
  FolderOpenIcon,
  InfoIcon,
  LockSimpleIcon,
  PencilSimpleIcon,
  ShareNetworkIcon,
  UsersThreeIcon,
  XIcon,
} from "@phosphor-icons/react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { ItemPreview } from "@/features/documents/components/item-preview"
import { StatusBadge } from "@/features/documents/components/status-badge"
import {
  TBrowserItem,
  TDocumentRow,
  TFolderItem,
  TItemActions,
} from "@/features/documents/data/types"
import { DocumentPresenter } from "@/features/documents/lib/document.presenter"
import { FolderPresenter } from "@/features/documents/lib/folder.presenter"

export interface IDetailsPanelProps {
  item: TBrowserItem | null
  folderName: string
  summaryLabel: string
  actions: TItemActions
  onClose: () => void
}

export function DetailsPanel({
  item,
  folderName,
  summaryLabel,
  actions,
  onClose,
}: IDetailsPanelProps) {
  if (!item) {
    return (
      <div className="flex flex-col items-center gap-4 px-6 py-12 text-center">
        <div className="relative">
          <FileTextIcon
            weight="duotone"
            className="size-20 text-primary/70"
            aria-hidden
          />
          <InfoIcon
            weight="fill"
            className="absolute -right-1 -bottom-1 size-8 rounded-full bg-card text-primary"
            aria-hidden
          />
        </div>
        <p className="text-sm text-muted-foreground">
          Select a file or folder to view details.
        </p>
        <p className="text-xs text-muted-foreground">
          {folderName} · {summaryLabel}
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5 p-5">
      <div className="flex items-start gap-2">
        <span className="flex-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Details
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          className="-mt-1 -mr-1"
          aria-label="Close details"
          onClick={onClose}
        >
          <XIcon />
        </Button>
      </div>

      {item.kind === "folder" && (
        <FolderDetails folder={item.folder} actions={actions} />
      )}
      {item.kind === "document" && (
        <DocumentDetails document={item.document} actions={actions} />
      )}
    </div>
  )
}

function FolderDetails({
  folder,
  actions,
}: {
  folder: TFolderItem
  actions: TItemActions
}) {
  return (
    <>
      <Preview
        item={{ kind: "folder", folder }}
        name={folder.name}
        subtitle={folder.metaLabel}
      />

      <div className="flex flex-wrap gap-2">
        <Button size="sm" render={<Link href={folder.href} />}>
          <FolderOpenIcon />
          Open
        </Button>
        {folder.canManage && (
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                actions.onShare({
                  kind: "folder",
                  id: folder.id,
                  title: folder.name,
                })
              }
            >
              <ShareNetworkIcon />
              Share
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => actions.onRename(folder)}
            >
              <PencilSimpleIcon />
              Rename
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => actions.onMove(FolderPresenter.toMoveItem(folder))}
            >
              <ArrowsOutCardinalIcon />
              Move
            </Button>
          </>
        )}
      </div>

      <Separator />

      <dl className="flex flex-col gap-3 text-sm">
        <SharingRow
          isRestricted={folder.isRestricted}
          sourceLabel={folder.sharingSourceLabel}
        />
        {!folder.canRead && (
          <DetailRow label="Access" value="Only items shared with you" />
        )}
      </dl>
    </>
  )
}

function DocumentDetails({
  document,
  actions,
}: {
  document: TDocumentRow
  actions: TItemActions
}) {
  const canMove = document.canShare && actions.canMove

  return (
    <>
      <Preview
        item={{ kind: "document", document }}
        name={document.title}
        subtitle={`${document.typeLabel} · ${document.sizeLabel}`}
      />

      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => actions.onOpenDocument(document.id)}>
          <EyeIcon />
          Preview
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={actions.downloadingId === document.id}
          onClick={() => actions.onDownload(document.id)}
        >
          <DownloadSimpleIcon />
          Download
        </Button>
        {document.canShare && (
          <Button
            variant="outline"
            size="sm"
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
          </Button>
        )}
        {canMove && (
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              actions.onMove(DocumentPresenter.toMoveItem(document))
            }
          >
            <ArrowsOutCardinalIcon />
            Move
          </Button>
        )}
      </div>

      {document.errorMessage && (
        <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {document.errorMessage}
        </p>
      )}

      <Separator />

      <dl className="flex flex-col gap-3 text-sm">
        <DetailRow
          label="Status"
          value={
            document.isProcessing || document.status === "failed" ? (
              <StatusBadge document={document} />
            ) : (
              "Ready for search"
            )
          }
        />
        <DetailRow label="Size" value={document.sizeLabel} />
        {document.pagesLabel && (
          <DetailRow label="Pages" value={document.pagesLabel} />
        )}
        <DetailRow label="Uploaded" value={document.uploadedLabel} />
        <DetailRow label="Uploaded by" value={document.uploadedByLabel} />
        <SharingRow
          isRestricted={document.isRestricted}
          sourceLabel={document.sharingSourceLabel}
        />
      </dl>
    </>
  )
}

function Preview({
  item,
  name,
  subtitle,
}: {
  item: TBrowserItem
  name: string
  subtitle: string
}) {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <ItemPreview
        item={item}
        variant="panel"
        className="aspect-[4/3] w-full rounded-xl border"
      />
      <div className="flex w-full min-w-0 flex-col gap-0.5">
        <p className="font-semibold break-words">{name}</p>
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  )
}

function DetailRow({
  label,
  value,
}: {
  label: string
  value: React.ReactNode
}) {
  return (
    <div className="grid grid-cols-[6rem_1fr] items-start gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{value}</dd>
    </div>
  )
}

function SharingRow({
  isRestricted,
  sourceLabel,
}: {
  isRestricted: boolean
  sourceLabel: string | null
}) {
  return (
    <DetailRow
      label="Sharing"
      value={
        <span className="flex flex-col gap-0.5">
          <span className="flex items-center gap-1.5">
            {isRestricted && <LockSimpleIcon className="size-4" />}
            {!isRestricted && <UsersThreeIcon className="size-4" />}
            {isRestricted ? "Restricted" : "Everyone in the workspace"}
          </span>
          {sourceLabel && (
            <span className="text-xs text-muted-foreground">{sourceLabel}</span>
          )}
        </span>
      }
    />
  )
}
