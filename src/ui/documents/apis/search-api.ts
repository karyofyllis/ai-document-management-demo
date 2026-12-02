import { apiRequest } from "@/shared/lib/api-client"
import { TSearchResult } from "@/ui/documents/data/types"

export type TSearchResponse = {
  results: TSearchResult[]
}

export const SearchApi = {
  search: (workspaceId: string, query: string) =>
    apiRequest<TSearchResponse>(
      `/api/workspaces/${workspaceId}/search?q=${encodeURIComponent(query)}`
    ),
}
