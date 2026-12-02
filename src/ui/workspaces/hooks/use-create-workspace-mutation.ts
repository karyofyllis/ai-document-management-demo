import { useMutation } from "@tanstack/react-query"
import { WorkspacesApi } from "@/ui/workspaces/apis/workspaces-api"
import { TCreateWorkspaceFormValues } from "@/ui/workspaces/schemas/create-workspace.schema"

export const useCreateWorkspaceMutation = () =>
  useMutation({
    mutationFn: (input: TCreateWorkspaceFormValues) =>
      WorkspacesApi.create(input),
  })
