import { container } from "@/core/container"
import { handleRouteError, parseBody } from "@/core/http"
import { requireActor } from "@/core/session"
import { ShareDocumentSchema } from "@/features/documents/schemas/share-document.schema"

type TParams = { params: Promise<{ workspaceId: string; documentId: string }> }

export async function GET(_req: Request, { params }: TParams) {
  try {
    const { workspaceId, documentId } = await params
    const actor = await requireActor()
    const sharing = await container.getDocumentSharing.execute(
      actor,
      workspaceId,
      documentId
    )

    return Response.json(sharing, {
      headers: { "Cache-Control": "private, no-store" },
    })
  } catch (error) {
    return handleRouteError(error)
  }
}

export async function PUT(req: Request, { params }: TParams) {
  try {
    const { workspaceId, documentId } = await params
    const actor = await requireActor()
    const input = await parseBody(req, ShareDocumentSchema)

    await container.updateDocumentSharing.execute(
      actor,
      workspaceId,
      documentId,
      input
    )

    return new Response(null, { status: 204 })
  } catch (error) {
    return handleRouteError(error)
  }
}

// Back to the folder's sharing
export async function DELETE(_req: Request, { params }: TParams) {
  try {
    const { workspaceId, documentId } = await params
    const actor = await requireActor()

    await container.resetDocumentSharing.execute(actor, workspaceId, documentId)

    return new Response(null, { status: 204 })
  } catch (error) {
    return handleRouteError(error)
  }
}
