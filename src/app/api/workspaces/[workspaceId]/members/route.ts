import { resolve } from "@/core/container"
import { ListMembers } from "@/domain/workspaces/use-cases/list-members.use-case"
import { handleRouteError } from "@/core/http"
import { requireActor } from "@/core/session"

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { workspaceId } = await params
    const actor = await requireActor()
    const result = await resolve(ListMembers).execute({ actor, workspaceId })

    return Response.json(result)
  } catch (error) {
    return handleRouteError(error)
  }
}
