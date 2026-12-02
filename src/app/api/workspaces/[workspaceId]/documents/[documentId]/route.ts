import { resolve } from "@/core/container"
import { RenameDocument } from "@/domain/documents/use-cases/rename-document.use-case"
import { handleRouteError, parseBody } from "@/core/http"
import { requireActor } from "@/core/session"
import { RenameDocumentSchema } from "@/ui/documents/schemas/rename-document.schema"

type TParams = { params: Promise<{ workspaceId: string; documentId: string }> }

export async function PATCH(req: Request, { params }: TParams) {
  try {
    const { workspaceId, documentId } = await params
    const actor = await requireActor()
    const { title } = await parseBody(req, RenameDocumentSchema)

    await resolve(RenameDocument).execute({
      actor,
      workspaceId,
      documentId,
      title,
    })

    return new Response(null, { status: 204 })
  } catch (error) {
    return handleRouteError(error)
  }
}
