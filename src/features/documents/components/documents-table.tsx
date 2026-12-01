"use client"

import {
  DotsThreeIcon,
  DownloadSimpleIcon,
  FilesIcon,
  LockSimpleIcon,
  ShareNetworkIcon,
} from "@phosphor-icons/react"
import { useState } from "react"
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
import { ShareDocumentDialog } from "@/features/documents/components/share-document-dialog"
import { TDocumentRow } from "@/features/documents/data/types"
import { useDocumentsQuery } from "@/features/documents/hooks/use-documents-query"
import { useDownloadDocumentMutation } from "@/features/documents/hooks/use-download-document-mutation"

export interface IDocumentsTableProps {
  workspaceId: string
  initialDocuments: TDocumentRow[]
}

export function DocumentsTable({
  workspaceId,
  initialDocuments,
}: IDocumentsTableProps) {
  const [sharingDocument, setSharingDocument] = useState<TDocumentRow | null>(
    null
  )
  const { data: documents, isError } = useDocumentsQuery(
    workspaceId,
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

  if (documents.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FilesIcon />
          </EmptyMedia>
          <EmptyTitle>No documents yet</EmptyTitle>
          <EmptyDescription>Uploaded documents appear here.</EmptyDescription>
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
            <TableHead>Title</TableHead>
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
                    {d.canShare && (
                      <DropdownMenuItem onClick={() => setSharingDocument(d)}>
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

      <ShareDocumentDialog
        workspaceId={workspaceId}
        document={sharingDocument}
        onClose={() => setSharingDocument(null)}
      />
    </div>
  )
}
