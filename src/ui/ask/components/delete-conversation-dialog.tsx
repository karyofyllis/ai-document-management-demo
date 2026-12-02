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
import { TConversationItem } from "@/ui/ask/data/types"
import { useDeleteConversationMutation } from "@/ui/ask/hooks/use-delete-conversation-mutation"

export interface IDeleteConversationDialogProps {
  workspaceId: string
  conversation: TConversationItem | null
  onClose: () => void
  onDeleted: (conversation: TConversationItem) => void
}

export function DeleteConversationDialog({
  workspaceId,
  conversation,
  onClose,
  onDeleted,
}: IDeleteConversationDialogProps) {
  const deleteMutation = useDeleteConversationMutation(workspaceId)

  const inProgress = deleteMutation.isPending

  const handleClose = () => {
    if (!inProgress) onClose()
  }

  const handleConfirm = () => {
    if (!conversation) return

    deleteMutation.mutate(conversation.id, {
      onSuccess: () => {
        onDeleted(conversation)
        onClose()
      },
      onError: (error) => {
        toast.error(error.message)
      },
    })
  }

  return (
    <Dialog
      open={conversation !== null}
      onOpenChange={(open) => !open && handleClose()}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete chat?</DialogTitle>
          <DialogDescription className="truncate">
            {conversation?.title}
          </DialogDescription>
        </DialogHeader>

        <p className="text-sm text-muted-foreground">
          The questions and answers in this chat will be removed for good.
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
