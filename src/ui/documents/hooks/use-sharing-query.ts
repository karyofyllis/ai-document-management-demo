import { useQuery } from "@tanstack/react-query"
import { DocumentsApi } from "@/ui/documents/apis/documents-api"
import { FoldersApi } from "@/ui/documents/apis/folders-api"
import { TShareTarget } from "@/ui/documents/data/types"
import { SharingPresenter } from "@/ui/documents/lib/sharing.presenter"

export const sharingQueryKey = (workspaceId: string, target: TShareTarget) => [
  "workspaces",
  workspaceId,
  "sharing",
  target.kind,
  target.id,
]

const fetchSharing = async (workspaceId: string, target: TShareTarget) =>
  target.kind === "document"
    ? SharingPresenter.fromDocument(
        await DocumentsApi.sharing(workspaceId, target.id)
      )
    : SharingPresenter.fromFolder(
        await FoldersApi.sharing(workspaceId, target.id)
      )

export const useSharingQuery = (
  workspaceId: string,
  target: TShareTarget | null
) =>
  useQuery({
    queryKey: target
      ? sharingQueryKey(workspaceId, target)
      : ["workspaces", workspaceId, "sharing", "none"],
    queryFn: () => fetchSharing(workspaceId, target!),
    enabled: target !== null,
    // Always load fresh grants when the dialog opens
    staleTime: 0,
    gcTime: 0,
  })
