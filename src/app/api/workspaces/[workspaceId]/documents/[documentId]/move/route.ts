import { resolve } from "@/core/container"
import { MoveDocument } from "@/domain/documents/use-cases/move-document.use-case"
import { handleRouteError, parseBody } from "@/core/http"
import { requireActor } from "@/core/session"
import { MoveDocumentSchema } from "@/ui/documents/schemas/folder.schema"

type TParams = { params: Promise<{ workspaceId: string; documentId: string }> }

export async function POST(req: Request, { params }: TParams) {
  try {
    const { workspaceId, documentId } = await params
    const actor = await requireActor()
    const { folderId } = await parseBody(req, MoveDocumentSchema)

    await resolve(MoveDocument).execute({
      actor,
      workspaceId,
      documentId,
      folderId,
    })

    return new Response(null, { status: 204 })
  } catch (error) {
    return handleRouteError(error)
  }
}
