import { useQuery } from "@tanstack/react-query"
import { FoldersApi } from "@/features/documents/apis/folders-api"
import { TFolderItem } from "@/features/documents/data/types"

export const foldersQueryKey = (workspaceId: string) => [
  "workspaces",
  workspaceId,
  "folders",
]

export const useFoldersQuery = (
  workspaceId: string,
  initialData: TFolderItem[]
) =>
  useQuery({
    queryKey: foldersQueryKey(workspaceId),
    queryFn: async () => (await FoldersApi.list(workspaceId)).folders,
    initialData,
  })
