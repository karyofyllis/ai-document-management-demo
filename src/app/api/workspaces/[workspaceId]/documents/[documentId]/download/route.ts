import { z } from "zod"
import { container } from "@/core/container"
import { handleRouteError } from "@/core/http"
import { requireActor } from "@/core/session"

const DispositionSchema = z.enum(["attachment", "inline"]).catch("attachment")

export async function GET(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string; documentId: string }> }
) {
  try {
    const { workspaceId, documentId } = await params
    const actor = await requireActor()
    const disposition = DispositionSchema.parse(
      new URL(req.url).searchParams.get("disposition")
    )
    const url = await container.getDownloadUrl.execute(
      actor,
      workspaceId,
      documentId,
      disposition
    )

    return Response.json(
      { url },
      { headers: { "Cache-Control": "private, no-store" } }
    )
  } catch (error) {
    return handleRouteError(error)
  }
}
