import { container } from "@/core/container"
import { handleRouteError, parseBody } from "@/core/http"
import { requireActor } from "@/core/session"
import { FolderPresenter } from "@/features/documents/lib/folder.presenter"
import { CreateFolderSchema } from "@/features/documents/schemas/folder.schema"

type TParams = { params: Promise<{ workspaceId: string }> }

export async function GET(_req: Request, { params }: TParams) {
  try {
    const { workspaceId } = await params
    const actor = await requireActor()
    const folders = await container.listFolders.execute(actor, workspaceId)

    return Response.json(
      { folders: folders.map(FolderPresenter.toItem) },
      { headers: { "Cache-Control": "private, no-store" } }
    )
  } catch (error) {
    return handleRouteError(error)
  }
}

export async function POST(req: Request, { params }: TParams) {
  try {
    const { workspaceId } = await params
    const actor = await requireActor()
    const input = await parseBody(req, CreateFolderSchema)
    const folder = await container.createFolder.execute(
      actor,
      workspaceId,
      input
    )

    return Response.json({ id: folder.id }, { status: 201 })
  } catch (error) {
    return handleRouteError(error)
  }
}
