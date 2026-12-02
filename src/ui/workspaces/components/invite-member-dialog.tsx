"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { CopyIcon, UserPlusIcon } from "@phosphor-icons/react"
import { useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"
import { Button } from "@/shared/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/shared/components/ui/dialog"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/shared/components/ui/field"
import { Input } from "@/shared/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"
import { TRoleOption } from "@/ui/workspaces/data/types"
import { useInviteMemberMutation } from "@/ui/workspaces/hooks/use-invite-member-mutation"
import {
  InviteMemberSchema,
  TInviteMemberFormValues,
} from "@/ui/workspaces/schemas/invite-member.schema"

export interface IInviteMemberDialogProps {
  workspaceId: string
  roleOptions: TRoleOption[]
}

export function InviteMemberDialog({
  workspaceId,
  roleOptions,
}: IInviteMemberDialogProps) {
  const [open, setOpen] = useState(false)
  const [inviteUrl, setInviteUrl] = useState<string | null>(null)
  const inviteMutation = useInviteMemberMutation(workspaceId)
  const form = useForm<TInviteMemberFormValues>({
    resolver: zodResolver(InviteMemberSchema),
    defaultValues: { email: "", role: "member" },
  })

  const inProgress = inviteMutation.isPending

  const handleOpenChange = (nextOpen: boolean) => {
    if (inProgress) return

    setOpen(nextOpen)

    if (!nextOpen) {
      form.reset()
      setInviteUrl(null)
    }
  }

  const handleSubmit = (data: TInviteMemberFormValues) => {
    inviteMutation.mutate(data, {
      onSuccess: ({ url }) => {
        setInviteUrl(url)
      },
      onError: (error) => {
        toast.error(error.message)
      },
    })
  }

  const handleCopy = async () => {
    if (!inviteUrl) return

    try {
      await navigator.clipboard.writeText(inviteUrl)
      toast.success("Link copied")
    } catch {
      toast.error("Could not copy the link")
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button />}>
        <UserPlusIcon />
        Invite
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite a member</DialogTitle>
          <DialogDescription>
            No email is sent. Share the link with the person you invite.
          </DialogDescription>
        </DialogHeader>

        {inviteUrl && (
          <Field>
            <FieldLabel htmlFor="invite-url">Invitation link</FieldLabel>
            <div className="flex gap-2">
              <Input id="invite-url" value={inviteUrl} readOnly />
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Copy link"
                onClick={handleCopy}
              >
                <CopyIcon />
              </Button>
            </div>
            <FieldDescription>
              They must sign in with {form.getValues("email")}. Expires in 48
              hours.
            </FieldDescription>
          </Field>
        )}

        {!inviteUrl && (
          <form
            id="invite-member-form"
            onSubmit={form.handleSubmit(handleSubmit)}
            noValidate
          >
            <FieldGroup>
              <Controller
                control={form.control}
                name="email"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="invite-email">Email</FieldLabel>
                    <Input
                      {...field}
                      id="invite-email"
                      type="email"
                      aria-invalid={fieldState.invalid}
                      disabled={inProgress}
                    />
                    <FieldError errors={[fieldState.error]} />
                  </Field>
                )}
              />

              <Controller
                control={form.control}
                name="role"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="invite-role">Role</FieldLabel>
                    <Select
                      items={roleOptions}
                      value={field.value}
                      onValueChange={(value) => value && field.onChange(value)}
                      disabled={inProgress}
                    >
                      <SelectTrigger id="invite-role" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {roleOptions.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FieldError errors={[fieldState.error]} />
                  </Field>
                )}
              />
            </FieldGroup>
          </form>
        )}

        <DialogFooter>
          {inviteUrl && (
            <Button type="button" onClick={() => handleOpenChange(false)}>
              Done
            </Button>
          )}
          {!inviteUrl && (
            <Button
              type="submit"
              form="invite-member-form"
              disabled={inProgress}
            >
              {inProgress ? "Creating link..." : "Create invite link"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
