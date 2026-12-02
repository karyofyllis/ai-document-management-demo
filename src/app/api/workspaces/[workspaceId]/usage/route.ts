import { resolve } from "@/core/container"
import { GetUsageReport } from "@/domain/usage/use-cases/get-usage-report.use-case"
import { AppError } from "@/core/errors"
import { handleRouteError } from "@/core/http"
import { requireActor } from "@/core/session"
import { UsageRangeSchema } from "@/ui/usage/schemas/usage-range.schema"

// ?range=7|30|90 days, 30 when missing
export async function GET(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { workspaceId } = await params
    const actor = await requireActor()
    const range = UsageRangeSchema.safeParse(
      new URL(req.url).searchParams.get("range") ?? undefined
    )
    if (!range.success) {
      throw new AppError("BAD_REQUEST", 400, "Range must be 7, 30 or 90")
    }

    const report = await resolve(GetUsageReport).execute({
      actor,
      workspaceId,
      range: range.data,
    })

    return Response.json(report, {
      headers: { "Cache-Control": "private, no-store" },
    })
  } catch (error) {
    return handleRouteError(error)
  }
}
