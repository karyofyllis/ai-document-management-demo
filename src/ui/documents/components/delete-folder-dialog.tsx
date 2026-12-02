"use client"

import { toast } from "sonner"
import { Button } from "@/shared/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog"
import { TFolderItem } from "@/ui/documents/data/types"
import { useDeleteFolderMutation } from "@/ui/documents/hooks/use-delete-folder-mutation"

export interface IDeleteFolderDialogProps {
  workspaceId: string
  folder: TFolderItem | null
  onClose: () => void
  onDeleted?: (folder: TFolderItem) => void
}

export function DeleteFolderDialog({
  workspaceId,
  folder,
  onClose,
  onDeleted,
}: IDeleteFolderDialogProps) {
  const deleteMutation = useDeleteFolderMutation(workspaceId)

  const inProgress = deleteMutation.isPending

  const handleClose = () => {
    if (!inProgress) onClose()
  }

  const handleConfirm = () => {
    if (!folder) return

    deleteMutation.mutate(folder.id, {
      onSuccess: () => {
        toast.success("Folder deleted")
        onDeleted?.(folder)
        onClose()
      },
      onError: (error) => {
        toast.error(error.message)
      },
    })
  }

  return (
    <Dialog
      open={folder !== null}
      onOpenChange={(open) => !open && handleClose()}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete folder?</DialogTitle>
          <DialogDescription className="truncate">
            {folder?.name}
          </DialogDescription>
        </DialogHeader>

        <p className="text-sm text-muted-foreground">
          Only empty folders can be deleted. Move or remove what is inside
          first.
        </p>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={inProgress}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleConfirm}
            disabled={inProgress}
          >
            {inProgress ? "Deleting..." : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
