import { container } from "@/core/container"
import { AppError } from "@/core/errors"
import { handleRouteError } from "@/core/http"
import { requireActor } from "@/core/session"
import { SearchPresenter } from "@/features/documents/lib/search.presenter"
import { SearchQuerySchema } from "@/features/documents/schemas/search.schema"

// ?q= matches file and folder names across the workspace
export async function GET(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { workspaceId } = await params
    const actor = await requireActor()
    const query = SearchQuerySchema.safeParse(
      new URL(req.url).searchParams.get("q")
    )
    if (!query.success) {
      throw new AppError("BAD_REQUEST", 400, "Search needs 1 to 100 characters")
    }

    const results = await container.searchItems.execute(
      actor,
      workspaceId,
      query.data
    )

    return Response.json(
      { results: SearchPresenter.toResults(workspaceId, results) },
      { headers: { "Cache-Control": "private, no-store" } }
    )
  } catch (error) {
    return handleRouteError(error)
  }
}
