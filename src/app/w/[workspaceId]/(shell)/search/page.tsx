import { resolve } from "@/core/container"
import { SearchItems } from "@/domain/documents/use-cases/search-items.use-case"
import { requirePageMember } from "@/core/session"
import { SearchResultsTable } from "@/ui/documents/components/search-results-table"
import { SearchPresenter } from "@/ui/documents/lib/search.presenter"
import { SearchQuerySchema } from "@/ui/documents/schemas/search.schema"

export default async function SearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ workspaceId: string }>
  searchParams: Promise<{ q?: string }>
}) {
  const { workspaceId } = await params
  const { q } = await searchParams
  const { actor } = await requirePageMember(workspaceId, "viewer")
  const query = SearchQuerySchema.safeParse(q)

  const results = query.success
    ? SearchPresenter.toResults(
        workspaceId,
        await resolve(SearchItems).execute({
          actor,
          workspaceId,
          query: query.data,
        })
      )
    : []

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="truncate text-2xl font-semibold tracking-tight">
          {query.success ? `Results for “${query.data}”` : "Search"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {query.success
            ? `${results.length} ${results.length === 1 ? "match" : "matches"} by name across the workspace. To search inside documents, use Ask.`
            : "Type in the search box to find files and folders."}
        </p>
      </div>

      {query.success && <SearchResultsTable results={results} />}
    </div>
  )
}
