"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"
import { useRedirect } from "@/shared/hooks/use-redirect"
import { Button } from "@/shared/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card"
import { Field, FieldError, FieldLabel } from "@/shared/components/ui/field"
import { Input } from "@/shared/components/ui/input"
import { useCreateWorkspaceMutation } from "@/ui/workspaces/hooks/use-create-workspace-mutation"
import {
  CreateWorkspaceSchema,
  TCreateWorkspaceFormValues,
} from "@/ui/workspaces/schemas/create-workspace.schema"

export function CreateWorkspaceForm() {
  const { isRedirecting, redirectTo } = useRedirect()
  const createMutation = useCreateWorkspaceMutation()
  const form = useForm<TCreateWorkspaceFormValues>({
    resolver: zodResolver(CreateWorkspaceSchema),
    defaultValues: { name: "" },
  })

  const inProgress = createMutation.isPending || isRedirecting

  const handleSubmit = (data: TCreateWorkspaceFormValues) => {
    createMutation.mutate(data, {
      onSuccess: ({ workspace }) => {
        redirectTo(`/w/${workspace.id}`)
      },
      onError: (error) => {
        toast.error(error.message)
      },
    })
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Create a workspace</CardTitle>
        <CardDescription>
          A workspace holds your team&apos;s documents. You will be its owner.
        </CardDescription>
      </CardHeader>

      <form onSubmit={form.handleSubmit(handleSubmit)} noValidate>
        <CardContent>
          <Controller
            control={form.control}
            name="name"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="workspace-name">Name</FieldLabel>
                <Input
                  {...field}
                  id="workspace-name"
                  placeholder="Acme Inc."
                  aria-invalid={fieldState.invalid}
                  disabled={inProgress}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
        </CardContent>

        <CardFooter className="mt-6">
          <Button type="submit" className="w-full" disabled={inProgress}>
            {inProgress ? "Creating..." : "Create workspace"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}
