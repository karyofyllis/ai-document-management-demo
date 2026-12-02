import { resolve } from "@/core/container"
import { DeleteFolder } from "@/domain/documents/use-cases/delete-folder.use-case"
import { MoveFolder } from "@/domain/documents/use-cases/move-folder.use-case"
import { RenameFolder } from "@/domain/documents/use-cases/rename-folder.use-case"
import { handleRouteError, parseBody } from "@/core/http"
import { requireActor } from "@/core/session"
import { UpdateFolderSchema } from "@/ui/documents/schemas/folder.schema"

type TParams = { params: Promise<{ workspaceId: string; folderId: string }> }

// { name } renames, { parentId } moves
export async function PATCH(req: Request, { params }: TParams) {
  try {
    const { workspaceId, folderId } = await params
    const actor = await requireActor()
    const input = await parseBody(req, UpdateFolderSchema)

    if ("name" in input) {
      await resolve(RenameFolder).execute({
        actor,
        workspaceId,
        id: folderId,
        name: input.name,
      })
    } else {
      await resolve(MoveFolder).execute({
        actor,
        workspaceId,
        id: folderId,
        parentId: input.parentId,
      })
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

    await resolve(DeleteFolder).execute({ actor, workspaceId, id: folderId })

    return new Response(null, { status: 204 })
  } catch (error) {
    return handleRouteError(error)
  }
}
