import { container } from "@/core/container"
import { handleRouteError, parseBody } from "@/core/http"
import { requireActor } from "@/core/session"
import { UpdateFolderSchema } from "@/features/documents/schemas/folder.schema"

type TParams = { params: Promise<{ workspaceId: string; folderId: string }> }

// { name } renames, { parentId } moves
export async function PATCH(req: Request, { params }: TParams) {
  try {
    const { workspaceId, folderId } = await params
    const actor = await requireActor()
    const input = await parseBody(req, UpdateFolderSchema)

    if ("name" in input) {
      await container.renameFolder.execute(
        actor,
        workspaceId,
        folderId,
        input.name
      )
    } else {
      await container.moveFolder.execute(
        actor,
        workspaceId,
        folderId,
        input.parentId
      )
    }

    return new Response(null, { status: 204 })
  } catch (error) {
    return handleRouteError(error)
  }
}

export async function DELETE(_req: Request, { params }: TParams) {
  try {
    const { workspaceId, folderId } = await params
    const actor = await requireActor()

    await container.deleteFolder.execute(actor, workspaceId, folderId)

    return new Response(null, { status: 204 })
  } catch (error) {
    return handleRouteError(error)
  }
}
