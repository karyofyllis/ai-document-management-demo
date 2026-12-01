import { container } from "@/core/container"
import { handleRouteError } from "@/core/http"
import { requireActor } from "@/core/session"

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { workspaceId } = await params
    const actor = await requireActor()
    const result = await container.listMembers.execute(actor, workspaceId)

    return Response.json(result)
  } catch (error) {
    return handleRouteError(error)
  }
}
