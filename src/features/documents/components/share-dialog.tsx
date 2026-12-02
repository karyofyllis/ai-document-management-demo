"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { ShareForm } from "@/features/documents/components/share-form"
import { TShareTarget } from "@/features/documents/data/types"
import { useSharingQuery } from "@/features/documents/hooks/use-sharing-query"
import { useMembersQuery } from "@/features/workspaces/hooks/use-members-query"

export interface IShareDialogProps {
  workspaceId: string
  target: TShareTarget | null
  onClose: () => void
}

export function ShareDialog({
  workspaceId,
  target,
  onClose,
}: IShareDialogProps) {
  const sharingQuery = useSharingQuery(workspaceId, target)
  const membersQuery = useMembersQuery(workspaceId, target !== null)

  const isLoading = sharingQuery.isPending || membersQuery.isPending
  const errorMessage =
    sharingQuery.error?.message ?? membersQuery.error?.message
  const title = target?.kind === "folder" ? "Share folder" : "Share document"

  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="truncate">
            {target?.title}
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
          <ShareForm
            key={`${sharingQuery.data.kind}-${sharingQuery.data.id}`}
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
