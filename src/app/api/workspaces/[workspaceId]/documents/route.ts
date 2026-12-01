import { container } from "@/core/container"
import { handleRouteError } from "@/core/http"
import { requireActor } from "@/core/session"
import { DocumentPresenter } from "@/features/documents/lib/document.presenter"

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { workspaceId } = await params
    const actor = await requireActor()
    const documents = await container.listDocuments.execute(actor, workspaceId)

    return Response.json({ documents: documents.map(DocumentPresenter.toRow) })
  } catch (error) {
    return handleRouteError(error)
  }
}
