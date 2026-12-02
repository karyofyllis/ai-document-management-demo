"use client"

import { zodResolver } from "@hookform/resolvers/zod"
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
import { TDocumentRow } from "@/ui/documents/data/types"
import { useRenameDocumentMutation } from "@/ui/documents/hooks/use-rename-document-mutation"
import {
  RenameDocumentSchema,
  TRenameDocumentValues,
} from "@/ui/documents/schemas/rename-document.schema"

export interface IRenameDocumentDialogProps {
  workspaceId: string
  document: TDocumentRow | null
  onClose: () => void
}

export function RenameDocumentDialog({
  workspaceId,
  document,
  onClose,
}: IRenameDocumentDialogProps) {
  const renameMutation = useRenameDocumentMutation(workspaceId)

  const inProgress = renameMutation.isPending

  // Closing mid-save would unmount the form and drop its error message
  const handleClose = () => {
    if (!inProgress) onClose()
  }

  return (
    <Dialog
      open={document !== null}
      onOpenChange={(open) => !open && handleClose()}
    >
      <DialogContent>
        {document && (
          <RenameDocumentForm
            key={document.id}
            document={document}
            renameMutation={renameMutation}
            onClose={handleClose}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

interface IRenameDocumentFormProps {
  document: TDocumentRow
  renameMutation: ReturnType<typeof useRenameDocumentMutation>
  onClose: () => void
}

function RenameDocumentForm({
  document,
  renameMutation,
  onClose,
}: IRenameDocumentFormProps) {
  const form = useForm<TRenameDocumentValues>({
    resolver: zodResolver(RenameDocumentSchema),
    defaultValues: {
      title: document.title,
    },
  })

  const inProgress = renameMutation.isPending

  const handleSubmit = ({ title }: TRenameDocumentValues) => {
    renameMutation.mutate(
      { documentId: document.id, title },
      {
        onSuccess: () => {
          toast.success("File renamed")
          onClose()
        },
        onError: (error) => {
          form.setError("title", { message: error.message })
        },
      }
    )
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={form.handleSubmit(handleSubmit)}
      noValidate
    >
      <DialogHeader>
        <DialogTitle>Rename file</DialogTitle>
      </DialogHeader>

      <Controller
        control={form.control}
        name="title"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="document-title">Name</FieldLabel>
            <Input
              {...field}
              id="document-title"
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
          onClick={onClose}
          disabled={inProgress}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={inProgress}>
          {inProgress ? "Saving..." : "Rename"}
        </Button>
      </DialogFooter>
    </form>
  )
}
