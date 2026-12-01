import { container } from "@/core/container"
import { handleRouteError } from "@/core/http"
import { requireActor } from "@/core/session"

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string; documentId: string }> }
) {
  try {
    const { workspaceId, documentId } = await params
    const actor = await requireActor()
    const document = await container.completeUpload.execute(
      actor,
      workspaceId,
      documentId
    )

    return Response.json({ documentId: document.id, status: document.status })
  } catch (error) {
    return handleRouteError(error)
  }
}
