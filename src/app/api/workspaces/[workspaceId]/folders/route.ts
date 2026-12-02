import { resolve } from "@/core/container"
import { CreateFolder } from "@/domain/documents/use-cases/create-folder.use-case"
import { ListFolders } from "@/domain/documents/use-cases/list-folders.use-case"
import { handleRouteError, parseBody } from "@/core/http"
import { requireActor } from "@/core/session"
import { FolderPresenter } from "@/ui/documents/lib/folder.presenter"
import { CreateFolderSchema } from "@/ui/documents/schemas/folder.schema"

type TParams = { params: Promise<{ workspaceId: string }> }

export async function GET(_req: Request, { params }: TParams) {
  try {
    const { workspaceId } = await params
    const actor = await requireActor()
    const folders = await resolve(ListFolders).execute({ actor, workspaceId })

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
    const folder = await resolve(CreateFolder).execute({
      actor,
      workspaceId,
      request: input,
    })

    return Response.json({ id: folder.id }, { status: 201 })
  } catch (error) {
    return handleRouteError(error)
  }
}
