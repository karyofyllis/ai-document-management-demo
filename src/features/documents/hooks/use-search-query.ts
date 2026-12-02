import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { SearchApi } from "@/features/documents/apis/search-api"

export const searchQueryKey = (workspaceId: string, query: string) => [
  "workspaces",
  workspaceId,
  "search",
  query,
]

export const useSearchQuery = (workspaceId: string, query: string) =>
  useQuery({
    queryKey: searchQueryKey(workspaceId, query),
    queryFn: async () => (await SearchApi.search(workspaceId, query)).results,
    enabled: query.length > 0,
    // Keep the last results on screen while the next keystroke loads
    placeholderData: keepPreviousData,
    staleTime: 10_000,
  })
