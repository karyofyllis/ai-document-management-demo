import { resolve } from "@/core/container"
import { GetFolderSharing } from "@/domain/documents/use-cases/get-folder-sharing.use-case"
import { ResetFolderSharing } from "@/domain/documents/use-cases/reset-folder-sharing.use-case"
import { UpdateFolderSharing } from "@/domain/documents/use-cases/update-folder-sharing.use-case"
import { handleRouteError, parseBody } from "@/core/http"
import { requireActor } from "@/core/session"
import { ShareDocumentSchema } from "@/ui/documents/schemas/share-document.schema"

type TParams = { params: Promise<{ workspaceId: string; folderId: string }> }

export async function GET(_req: Request, { params }: TParams) {
  try {
    const { workspaceId, folderId } = await params
    const actor = await requireActor()
    const sharing = await resolve(GetFolderSharing).execute({
      actor,
      workspaceId,
      id: folderId,
    })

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

    await resolve(UpdateFolderSharing).execute({
      actor,
      workspaceId,
      id: folderId,
      request: input,
    })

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

    await resolve(ResetFolderSharing).execute({
      actor,
      workspaceId,
      id: folderId,
    })

    return new Response(null, { status: 204 })
  } catch (error) {
    return handleRouteError(error)
  }
}
