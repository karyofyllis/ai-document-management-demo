import { container } from "@/core/container"
import { handleRouteError, parseBody } from "@/core/http"
import { requireActor } from "@/core/session"
import { CreateWorkspaceSchema } from "@/features/workspaces/schemas/create-workspace.schema"

export async function GET() {
  try {
    const actor = await requireActor()
    const workspaces = await container.listMyWorkspaces.execute(actor)

    return Response.json({ workspaces })
  } catch (error) {
    return handleRouteError(error)
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireActor()
    const input = await parseBody(req, CreateWorkspaceSchema)
    const workspace = await container.createWorkspace.execute(actor, input)

    return Response.json({ workspace }, { status: 201 })
  } catch (error) {
    return handleRouteError(error)
  }
}
