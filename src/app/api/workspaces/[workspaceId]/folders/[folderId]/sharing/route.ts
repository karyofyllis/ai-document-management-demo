import { container } from "@/core/container"
import { handleRouteError, parseBody } from "@/core/http"
import { requireActor } from "@/core/session"
import { ShareDocumentSchema } from "@/features/documents/schemas/share-document.schema"

type TParams = { params: Promise<{ workspaceId: string; folderId: string }> }

export async function GET(_req: Request, { params }: TParams) {
  try {
    const { workspaceId, folderId } = await params
    const actor = await requireActor()
    const sharing = await container.getFolderSharing.execute(
      actor,
      workspaceId,
      folderId
    )

    return Response.json(sharing, {
      headers: { "Cache-Control": "private, no-store" },
    })
  } catch (error) {
    return handleRouteError(error)
  }
}

// Own sharing: stops inheriting and cascades to everything that inherits below
export async function PUT(req: Request, { params }: TParams) {
  try {
    const { workspaceId, folderId } = await params
    const actor = await requireActor()
    const input = await parseBody(req, ShareDocumentSchema)

    await container.updateFolderSharing.execute(
      actor,
      workspaceId,
      folderId,
      input
    )

    return new Response(null, { status: 204 })
  } catch (error) {
    return handleRouteError(error)
  }
}

// Back to the parent folder's sharing
export async function DELETE(_req: Request, { params }: TParams) {
  try {
    const { workspaceId, folderId } = await params
    const actor = await requireActor()

    await container.resetFolderSharing.execute(actor, workspaceId, folderId)

    return new Response(null, { status: 204 })
  } catch (error) {
    return handleRouteError(error)
  }
}
