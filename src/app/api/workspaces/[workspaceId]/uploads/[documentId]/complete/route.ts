import { resolve } from "@/core/container"
import { CompleteUpload } from "@/domain/documents/use-cases/complete-upload.use-case"
import { handleRouteError } from "@/core/http"
import { requireActor } from "@/core/session"

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string; documentId: string }> }
) {
  try {
    const { workspaceId, documentId } = await params
    const actor = await requireActor()
    const document = await resolve(CompleteUpload).execute({
      actor,
      workspaceId,
      documentId,
    })

    return Response.json({ documentId: document.id, status: document.status })
  } catch (error) {
    return handleRouteError(error)
  }
}
