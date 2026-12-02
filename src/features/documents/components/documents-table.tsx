"use client"

import {
  ArrowsOutCardinalIcon,
  DotsThreeIcon,
  DownloadSimpleIcon,
  FilesIcon,
  FolderIcon,
  LockSimpleIcon,
  PencilSimpleIcon,
  ShareNetworkIcon,
  TrashIcon,
} from "@phosphor-icons/react"
import Link from "next/link"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  TDocumentRow,
  TFolderItem,
  TMoveItem,
  TShareTarget,
} from "@/features/documents/data/types"
import { useDocumentsQuery } from "@/features/documents/hooks/use-documents-query"
import { useDownloadDocumentMutation } from "@/features/documents/hooks/use-download-document-mutation"

export interface IDocumentsTableProps {
  workspaceId: string
  folderId: string | null
  folders: TFolderItem[]
  initialDocuments: TDocumentRow[]
  // Members and above; viewers stay read-only
  canMove: boolean
  onShare: (target: TShareTarget) => void
  onMove: (item: TMoveItem) => void
  onRename: (folder: TFolderItem) => void
  onDelete: (folder: TFolderItem) => void
}

export function DocumentsTable({
  workspaceId,
  folderId,
  folders,
  initialDocuments,
  canMove,
  onShare,
  onMove,
  onRename,
  onDelete,
}: IDocumentsTableProps) {
  const { data: documents, isError } = useDocumentsQuery(
    workspaceId,
    folderId,
    initialDocuments
  )
  const downloadMutation = useDownloadDocumentMutation(workspaceId)

  const downloadingId = downloadMutation.isPending
    ? downloadMutation.variables
    : null

  const handleDownload = (documentId: string) => {
    downloadMutation.mutate(documentId, {
      onError: (error) => {
        toast.error(error.message)
      },
    })
  }

  const handleMoveDocument = (d: TDocumentRow) => {
    onMove({
      kind: "document",
      id: d.id,
      title: d.title,
      parentId: d.folderId,
      inheritsAcl: d.inheritsAcl,
    })
  }

  const handleMoveFolder = (f: TFolderItem) => {
    onMove({
      kind: "folder",
      id: f.id,
      title: f.name,
      parentId: f.parentId,
      inheritsAcl: f.inheritsAcl,
    })
  }

  if (folders.length === 0 && documents.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FilesIcon />
          </EmptyMedia>
          <EmptyTitle>Nothing here yet</EmptyTitle>
          <EmptyDescription>
            Folders and uploaded documents appear here.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      {isError && (
        <p className="text-sm text-destructive">
          Could not refresh the list. Showing the last known documents.
        </p>
      )}

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Size</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Uploaded</TableHead>
            <TableHead className="w-12">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {folders.map((f) => (
            <TableRow key={f.id}>
              <TableCell className="max-w-80" colSpan={5}>
                <div className="flex items-center gap-2">
                  <FolderIcon
                    weight="fill"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                  <Link
                    href={f.href}
                    className="truncate font-medium hover:underline"
                  >
                    {f.name}
                  </Link>
                  {f.isRestricted && (
                    <Badge variant="outline">
                      <LockSimpleIcon />
                      Restricted
                    </Badge>
                  )}
                  {!f.canRead && (
                    <span className="text-xs text-muted-foreground">
                      Only items shared with you
                    </span>
                  )}
                </div>
              </TableCell>
              <TableCell>
                {f.canManage && (
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Actions for ${f.name}`}
                        />
                      }
                    >
                      <DotsThreeIcon />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => onRename(f)}>
                        <PencilSimpleIcon />
                        Rename
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleMoveFolder(f)}>
                        <ArrowsOutCardinalIcon />
                        Move
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() =>
                          onShare({ kind: "folder", id: f.id, title: f.name })
                        }
                      >
                        <ShareNetworkIcon />
                        Share
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => onDelete(f)}
                      >
                        <TrashIcon />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </TableCell>
            </TableRow>
          ))}

          {documents.map((d) => (
            <TableRow key={d.id}>
              <TableCell className="max-w-80">
                <div className="flex items-center gap-2">
                  <span className="truncate font-medium">{d.title}</span>
                  {d.isRestricted && (
                    <Badge variant="outline">
                      <LockSimpleIcon />
                      Restricted
                    </Badge>
                  )}
                </div>
              </TableCell>
              <TableCell>{d.typeLabel}</TableCell>
              <TableCell className="tabular-nums">{d.sizeLabel}</TableCell>
              <TableCell>
                <Badge variant={d.statusVariant}>{d.statusLabel}</Badge>
                {d.errorMessage && (
                  <p className="mt-1 max-w-56 text-xs whitespace-normal text-destructive">
                    {d.errorMessage}
                  </p>
                )}
              </TableCell>
              <TableCell className="text-muted-foreground">
                {d.uploadedLabel}
              </TableCell>
              <TableCell>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Actions for ${d.title}`}
                      />
                    }
                  >
                    <DotsThreeIcon />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      disabled={downloadingId === d.id}
                      onClick={() => handleDownload(d.id)}
                    >
                      <DownloadSimpleIcon />
                      Download
                    </DropdownMenuItem>
                    {d.canShare && canMove && (
                      <DropdownMenuItem onClick={() => handleMoveDocument(d)}>
                        <ArrowsOutCardinalIcon />
                        Move
                      </DropdownMenuItem>
                    )}
                    {d.canShare && (
                      <DropdownMenuItem
                        onClick={() =>
                          onShare({
                            kind: "document",
                            id: d.id,
                            title: d.title,
                          })
                        }
                      >
                        <ShareNetworkIcon />
                        Share
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
