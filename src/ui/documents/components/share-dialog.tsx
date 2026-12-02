"use client"

import { useIsMutating } from "@tanstack/react-query"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog"
import { Skeleton } from "@/shared/components/ui/skeleton"
import { ShareForm } from "@/ui/documents/components/share-form"
import { TShareTarget } from "@/ui/documents/data/types"
import { useSharingQuery } from "@/ui/documents/hooks/use-sharing-query"
import { sharingMutationKey } from "@/ui/documents/hooks/use-update-sharing-mutation"
import { useMembersQuery } from "@/ui/workspaces/hooks/use-members-query"

export interface IShareDialogProps {
  workspaceId: string
  target: TShareTarget | null
  onClose: () => void
  onSaved?: () => void
}

export function ShareDialog({
  workspaceId,
  target,
  onClose,
  onSaved,
}: IShareDialogProps) {
  const sharingQuery = useSharingQuery(workspaceId, target)
  const membersQuery = useMembersQuery(workspaceId, target !== null)
  const isSaving =
    useIsMutating({ mutationKey: sharingMutationKey(workspaceId) }) > 0

  const isLoading = sharingQuery.isPending || membersQuery.isPending
  const errorMessage =
    sharingQuery.error?.message ?? membersQuery.error?.message
  const title = target?.kind === "folder" ? "Share folder" : "Share document"

  // Closing mid-save would unmount the form and drop its success or error toast
  const handleClose = () => {
    if (!isSaving) onClose()
  }

  return (
    <Dialog
      open={target !== null}
      onOpenChange={(open) => !open && handleClose()}
    >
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
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
