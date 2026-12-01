"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { TDocumentRow } from "@/features/documents/data/types"
import { useDocumentSharingQuery } from "@/features/documents/hooks/use-document-sharing-query"
import { ShareDocumentForm } from "@/features/documents/components/share-document-form"
import { useMembersQuery } from "@/features/workspaces/hooks/use-members-query"

export interface IShareDocumentDialogProps {
  workspaceId: string
  document: TDocumentRow | null
  onClose: () => void
}

export function ShareDocumentDialog({
  workspaceId,
  document,
  onClose,
}: IShareDocumentDialogProps) {
  const sharingQuery = useDocumentSharingQuery(
    workspaceId,
    document?.id ?? null
  )
  const membersQuery = useMembersQuery(workspaceId, document !== null)

  const isLoading = sharingQuery.isPending || membersQuery.isPending
  const errorMessage =
    sharingQuery.error?.message ?? membersQuery.error?.message

  return (
    <Dialog
      open={document !== null}
      onOpenChange={(open) => !open && onClose()}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share document</DialogTitle>
          <DialogDescription className="truncate">
            {document?.title}
          </DialogDescription>
        </DialogHeader>

        {errorMessage && (
          <p className="text-sm text-destructive">{errorMessage}</p>
        )}

        {!errorMessage && isLoading && (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        )}

        {!errorMessage && sharingQuery.data && membersQuery.data && (
          <ShareDocumentForm
            workspaceId={workspaceId}
            sharing={sharingQuery.data}
            members={membersQuery.data}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
