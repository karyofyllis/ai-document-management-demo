import { useMutation } from "@tanstack/react-query"
import { WorkspacesApi } from "@/features/workspaces/apis/workspaces-api"
import { TCreateWorkspaceFormValues } from "@/features/workspaces/schemas/create-workspace.schema"

export const useCreateWorkspaceMutation = () =>
  useMutation({
    mutationFn: (input: TCreateWorkspaceFormValues) =>
      WorkspacesApi.create(input),
  })
