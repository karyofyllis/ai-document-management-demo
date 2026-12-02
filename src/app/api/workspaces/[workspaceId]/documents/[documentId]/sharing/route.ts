import { resolve } from "@/core/container"
import { GetDocumentSharing } from "@/domain/documents/use-cases/get-document-sharing.use-case"
import { ResetDocumentSharing } from "@/domain/documents/use-cases/reset-document-sharing.use-case"
import { UpdateDocumentSharing } from "@/domain/documents/use-cases/update-document-sharing.use-case"
import { handleRouteError, parseBody } from "@/core/http"
import { requireActor } from "@/core/session"
import { ShareDocumentSchema } from "@/ui/documents/schemas/share-document.schema"

type TParams = { params: Promise<{ workspaceId: string; documentId: string }> }

export async function GET(_req: Request, { params }: TParams) {
  try {
    const { workspaceId, documentId } = await params
    const actor = await requireActor()
    const sharing = await resolve(GetDocumentSharing).execute({
      actor,
      workspaceId,
      documentId,
    })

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

    await resolve(UpdateDocumentSharing).execute({
      actor,
      workspaceId,
      documentId,
      request: input,
    })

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

    await resolve(ResetDocumentSharing).execute({
      actor,
      workspaceId,
      documentId,
    })

    return new Response(null, { status: 204 })
  } catch (error) {
    return handleRouteError(error)
  }
}
