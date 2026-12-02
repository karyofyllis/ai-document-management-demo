import { apiRequest } from "@/lib/api-client"
import { TSearchResult } from "@/features/documents/data/types"

export type TSearchResponse = {
  results: TSearchResult[]
}

export const SearchApi = {
  search: (workspaceId: string, query: string) =>
    apiRequest<TSearchResponse>(
      `/api/workspaces/${workspaceId}/search?q=${encodeURIComponent(query)}`
    ),
}
