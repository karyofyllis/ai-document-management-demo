import { resolve } from "@/core/container"
import { CreateWorkspace } from "@/domain/workspaces/use-cases/create-workspace.use-case"
import { ListMyWorkspaces } from "@/domain/workspaces/use-cases/list-my-workspaces.use-case"
import { handleRouteError, parseBody } from "@/core/http"
import { requireActor } from "@/core/session"
import { CreateWorkspaceSchema } from "@/ui/workspaces/schemas/create-workspace.schema"

export async function GET() {
  try {
    const actor = await requireActor()
    const workspaces = await resolve(ListMyWorkspaces).execute({ actor })

    return Response.json({ workspaces })
  } catch (error) {
    return handleRouteError(error)
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireActor()
    const input = await parseBody(req, CreateWorkspaceSchema)
    const workspace = await resolve(CreateWorkspace).execute({
      actor,
      request: input,
    })

    return Response.json({ workspace }, { status: 201 })
  } catch (error) {
    return handleRouteError(error)
  }
}
