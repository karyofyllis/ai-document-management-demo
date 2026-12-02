"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useIsMutating } from "@tanstack/react-query"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"
import { Button } from "@/shared/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog"
import { Field, FieldError, FieldLabel } from "@/shared/components/ui/field"
import { Input } from "@/shared/components/ui/input"
import {
  folderNameMutationKey,
  useCreateFolderMutation,
} from "@/ui/documents/hooks/use-create-folder-mutation"
import { useRenameFolderMutation } from "@/ui/documents/hooks/use-rename-folder-mutation"
import {
  RenameFolderSchema,
  TRenameFolderValues,
} from "@/ui/documents/schemas/folder.schema"

// Create in parentId, or rename folderId
export type TFolderNameMode =
  | { type: "create"; parentId: string | null }
  | { type: "rename"; folderId: string; name: string }

export interface IFolderNameDialogProps {
  workspaceId: string
  mode: TFolderNameMode | null
  onClose: () => void
}

export function FolderNameDialog({
  workspaceId,
  mode,
  onClose,
}: IFolderNameDialogProps) {
  const inProgress =
    useIsMutating({ mutationKey: folderNameMutationKey(workspaceId) }) > 0

  // Closing mid-save would unmount the form and drop its error message
  const handleClose = () => {
    if (!inProgress) onClose()
  }

  return (
    <Dialog
      open={mode !== null}
      onOpenChange={(open) => !open && handleClose()}
    >
      <DialogContent>
        {mode && (
          <FolderNameForm
            key={mode.type === "rename" ? mode.folderId : "create"}
            workspaceId={workspaceId}
            mode={mode}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

interface IFolderNameFormProps {
  workspaceId: string
  mode: TFolderNameMode
  onClose: () => void
}

function FolderNameForm({ workspaceId, mode, onClose }: IFolderNameFormProps) {
  const createMutation = useCreateFolderMutation(workspaceId)
  const renameMutation = useRenameFolderMutation(workspaceId)
  const form = useForm<TRenameFolderValues>({
    resolver: zodResolver(RenameFolderSchema),
    defaultValues: {
      name: mode.type === "rename" ? mode.name : "",
    },
  })

  const inProgress = createMutation.isPending || renameMutation.isPending
  const isCreate = mode.type === "create"

  const handleClose = () => {
    if (!inProgress) onClose()
  }

  const handleSubmit = ({ name }: TRenameFolderValues) => {
    const callbacks = {
      onSuccess: () => {
        toast.success(isCreate ? "Folder created" : "Folder renamed")
        onClose()
      },
      onError: (error: Error) => {
        form.setError("name", { message: error.message })
      },
    }

    if (mode.type === "create") {
      createMutation.mutate({ name, parentId: mode.parentId }, callbacks)
      return
    }

    renameMutation.mutate({ folderId: mode.folderId, name }, callbacks)
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={form.handleSubmit(handleSubmit)}
      noValidate
    >
      <DialogHeader>
        <DialogTitle>{isCreate ? "New folder" : "Rename folder"}</DialogTitle>
      </DialogHeader>

      <Controller
        control={form.control}
        name="name"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="folder-name">Name</FieldLabel>
            <Input
              {...field}
              id="folder-name"
              autoComplete="off"
              autoFocus
              aria-invalid={fieldState.invalid}
              disabled={inProgress}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={handleClose}
          disabled={inProgress}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={inProgress}>
          {inProgress ? "Saving..." : isCreate ? "Create" : "Rename"}
        </Button>
      </DialogFooter>
    </form>
  )
}
