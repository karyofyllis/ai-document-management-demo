"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { ArrowCounterClockwiseIcon, TrashIcon } from "@phosphor-icons/react"
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"
import { Button } from "@/shared/components/ui/button"
import { DialogFooter } from "@/shared/components/ui/dialog"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/shared/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"
import { TGrantAccess } from "@/domain/documents/entities/document-access.entity"
import { TShareMember, TSharing } from "@/ui/documents/data/types"
import { useResetSharingMutation } from "@/ui/documents/hooks/use-reset-sharing-mutation"
import { useUpdateSharingMutation } from "@/ui/documents/hooks/use-update-sharing-mutation"
import { DocumentPresenter } from "@/ui/documents/lib/document.presenter"
import { SharingPresenter } from "@/ui/documents/lib/sharing.presenter"
import {
  ShareDocumentSchema,
  TShareDocumentValues,
} from "@/ui/documents/schemas/share-document.schema"

const VISIBILITY_OPTIONS = [
  { value: "workspace", label: "Everyone in the workspace" },
  { value: "restricted", label: "Only people and roles below" },
]

const ACCESS_OPTIONS = [
  { value: "read", label: "Can view" },
  { value: "manage", label: "Can share" },
]

export interface IShareFormProps {
  workspaceId: string
  sharing: TSharing
  members: TShareMember[]
  onClose: () => void
  onSaved?: () => void
}

export function ShareForm({
  workspaceId,
  sharing,
  members,
  onClose,
  onSaved,
}: IShareFormProps) {
  const updateMutation = useUpdateSharingMutation(
    workspaceId,
    sharing.kind,
    sharing.id
  )
  const resetMutation = useResetSharingMutation(
    workspaceId,
    sharing.kind,
    sharing.id
  )
  const form = useForm<TShareDocumentValues>({
    resolver: zodResolver(ShareDocumentSchema),
    defaultValues: {
      visibility: sharing.visibility,
      grants: sharing.grants,
    },
  })
  const { fields, append, remove, update } = useFieldArray({
    control: form.control,
    name: "grants",
  })
  const visibility = useWatch({ control: form.control, name: "visibility" })

  const inProgress = updateMutation.isPending || resetMutation.isPending
  const isRestricted = visibility === "restricted"
  const inheritanceNote = SharingPresenter.inheritanceNote(sharing)
  const canReset = !!sharing.parentName && !sharing.inheritsAcl
  const personOptions = DocumentPresenter.toPersonOptions(
    members,
    fields,
    sharing.ownerId
  )
  const roleOptions = DocumentPresenter.toRoleOptions(fields)

  const handleClose = () => {
    if (!inProgress) onClose()
  }

  const handleAddPerson = (userId: string | null) => {
    if (!userId) return

    append({ subjectType: "user", subjectId: userId, access: "read" })
  }

  const handleAddRole = (role: string | null) => {
    if (!role) return

    append({ subjectType: "role", subjectId: role, access: "read" })
  }

  const handleAccessChange = (index: number, access: TGrantAccess | null) => {
    if (!access) return

    update(index, { ...fields[index], access })
  }

  const handleReset = () => {
    resetMutation.mutate(undefined, {
      onSuccess: () => {
        toast.success(`Now uses the sharing of ${sharing.parentName}`)
        onSaved?.()
        onClose()
      },
      onError: (error) => {
        toast.error(error.message)
      },
    })
  }

  const handleSubmit = (data: TShareDocumentValues) => {
    updateMutation.mutate(data, {
      onSuccess: () => {
        toast.success("Sharing updated")
        onSaved?.()
        onClose()
      },
      onError: (error) => {
        toast.error(error.message)
      },
    })
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={form.handleSubmit(handleSubmit)}
      noValidate
    >
      {inheritanceNote && (
        <div className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
          <span className="flex-1 text-muted-foreground">
            {inheritanceNote}
          </span>
          {canReset && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleReset}
              disabled={inProgress}
            >
              <ArrowCounterClockwiseIcon />
              Use folder sharing
            </Button>
          )}
        </div>
      )}

      <FieldGroup>
        <Controller
          control={form.control}
          name="visibility"
          render={({ field }) => (
            <Field>
              <FieldLabel htmlFor="share-visibility">Who can see it</FieldLabel>
              <Select
                items={VISIBILITY_OPTIONS}
                value={field.value}
                onValueChange={(value) => value && field.onChange(value)}
                disabled={inProgress}
              >
                <SelectTrigger id="share-visibility" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {VISIBILITY_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldDescription>
                {SharingPresenter.ownerHint(sharing)}
                {sharing.kind === "folder" &&
                  " Folders and documents inside follow unless they have their own sharing."}
              </FieldDescription>
            </Field>
          )}
        />

        {isRestricted && (
          <Field>
            <FieldLabel>Shared with</FieldLabel>

            {fields.length === 0 && (
              <p className="text-sm text-muted-foreground">Nobody else yet.</p>
            )}

            {fields.length > 0 && (
              <ul className="flex flex-col gap-2">
                {fields.map((f, index) => {
                  const row = DocumentPresenter.toGrantRow(f, members)

                  return (
                    <li key={f.id} className="flex items-center gap-2">
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-sm font-medium">
                          {row.label}
                        </span>
                        <span className="truncate text-xs text-muted-foreground">
                          {row.description}
                        </span>
                      </div>
                      <Select
                        items={ACCESS_OPTIONS}
                        value={f.access}
                        onValueChange={(value) =>
                          handleAccessChange(
                            index,
                            value as TGrantAccess | null
                          )
                        }
                        disabled={inProgress}
                      >
                        <SelectTrigger
                          size="sm"
                          aria-label={`Access for ${row.label}`}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ACCESS_OPTIONS.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove ${row.label}`}
                        disabled={inProgress}
                        onClick={() => remove(index)}
                      >
                        <TrashIcon />
                      </Button>
                    </li>
                  )
                })}
              </ul>
            )}

            <div className="flex flex-col gap-2 sm:flex-row">
              <Select
                items={personOptions}
                value={null}
                onValueChange={handleAddPerson}
                disabled={inProgress || personOptions.length === 0}
              >
                <SelectTrigger
                  className="w-full sm:flex-1"
                  aria-label="Add a person"
                >
                  <SelectValue placeholder="Add a person" />
                </SelectTrigger>
                <SelectContent>
                  {personOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                items={roleOptions}
                value={null}
                onValueChange={handleAddRole}
                disabled={inProgress || roleOptions.length === 0}
              >
                <SelectTrigger
                  className="w-full sm:flex-1"
                  aria-label="Add a role"
                >
                  <SelectValue placeholder="Add a role" />
                </SelectTrigger>
                <SelectContent>
                  {roleOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </Field>
        )}
      </FieldGroup>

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
          {inProgress ? "Saving..." : "Save"}
        </Button>
      </DialogFooter>
    </form>
  )
}
