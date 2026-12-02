"use client"

import { FolderIcon, HouseIcon, InfoIcon } from "@phosphor-icons/react"
import { useIsMutating } from "@tanstack/react-query"
import { useState } from "react"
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
import { ScrollArea } from "@/shared/components/ui/scroll-area"
import { TFolderItem, TMoveItem } from "@/ui/documents/data/types"
import {
  moveItemMutationKey,
  useMoveItemMutation,
} from "@/ui/documents/hooks/use-move-item-mutation"
import { FolderPresenter } from "@/ui/documents/lib/folder.presenter"

export interface IMoveDialogProps {
  workspaceId: string
  item: TMoveItem | null
  folders: TFolderItem[]
  canAddToRoot: boolean
  onClose: () => void
  onMoved?: () => void
}

export function MoveDialog({
  workspaceId,
  item,
  folders,
  canAddToRoot,
  onClose,
  onMoved,
}: IMoveDialogProps) {
  const inProgress =
    useIsMutating({ mutationKey: moveItemMutationKey(workspaceId) }) > 0

  // Closing mid-move would unmount the form and drop its success or error toast
  const handleClose = () => {
    if (!inProgress) onClose()
  }

  return (
    <Dialog
      open={item !== null}
      onOpenChange={(open) => !open && handleClose()}
    >
      <DialogContent>
        {item && (
          <MoveForm
            key={`${item.kind}-${item.id}`}
            workspaceId={workspaceId}
            item={item}
            folders={folders}
            canAddToRoot={canAddToRoot}
            onClose={onClose}
            onMoved={onMoved}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

interface IMoveFormProps {
  workspaceId: string
  item: TMoveItem
  folders: TFolderItem[]
  canAddToRoot: boolean
  onClose: () => void
  onMoved?: () => void
}

function MoveForm({
  workspaceId,
  item,
  folders,
  canAddToRoot,
  onClose,
  onMoved,
}: IMoveFormProps) {
  const [targetId, setTargetId] = useState<string | null>(item.parentId)
  const moveMutation = useMoveItemMutation(workspaceId)

  const inProgress = moveMutation.isPending
  const hasChanged = targetId !== item.parentId
  const targets = FolderPresenter.moveTargets(folders, {
    canAddToRoot,
    movingFolderId: item.kind === "folder" ? item.id : undefined,
  })

  const handleClose = () => {
    if (!inProgress) onClose()
  }

  const handleMove = () => {
    moveMutation.mutate(
      { item, targetId },
      {
        onSuccess: () => {
          toast.success("Moved")
          onMoved?.()
          onClose()
        },
        onError: (error) => {
          toast.error(error.message)
        },
      }
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Move</DialogTitle>
        <DialogDescription className="truncate">{item.title}</DialogDescription>
      </DialogHeader>

      <ScrollArea className="max-h-72 rounded-lg border">
        <ul className="flex flex-col p-1" aria-label="Folders">
          {targets.map((t) => (
            <li key={t.id ?? "root"}>
              <Button
                type="button"
                variant={t.id === targetId ? "secondary" : "ghost"}
                size="sm"
                className="w-full justify-start"
                style={{ paddingLeft: `${0.5 + t.depth * 1.25}rem` }}
                disabled={t.disabled || inProgress}
                aria-pressed={t.id === targetId}
                onClick={() => setTargetId(t.id)}
              >
                {t.id === null && <HouseIcon />}
                {t.id !== null && <FolderIcon />}
                <span className="truncate">{t.name}</span>
              </Button>
            </li>
          ))}
        </ul>
      </ScrollArea>

      <p className="flex gap-2 text-xs text-muted-foreground">
        <InfoIcon className="mt-0.5 size-3.5 shrink-0" />
        {item.inheritsAcl
          ? "It uses its folder's sharing, so access will change to match the new folder."
          : "Its own sharing is kept. Without custom sharing it follows the new folder."}
      </p>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={handleClose}
          disabled={inProgress}
        >
          Cancel
        </Button>
        <Button onClick={handleMove} disabled={!hasChanged || inProgress}>
          {inProgress ? "Moving..." : "Move here"}
        </Button>
      </DialogFooter>
    </div>
  )
}
