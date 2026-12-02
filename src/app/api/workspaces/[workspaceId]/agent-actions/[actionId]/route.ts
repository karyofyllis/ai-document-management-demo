import { resolve } from "@/core/container"
import { ResolveAction } from "@/domain/agent/use-cases/resolve-action.use-case"
import { handleRouteError, parseBody } from "@/core/http"
import { requireActor } from "@/core/session"
import { AskPresenter } from "@/ui/ask/lib/ask.presenter"
import { ResolveActionSchema } from "@/ui/ask/schemas/resolve-action.schema"

type TParams = { params: Promise<{ workspaceId: string; actionId: string }> }

// Approve or reject a suggested change; the user comes from the session, never from the body
export async function POST(req: Request, { params }: TParams) {
  try {
    const { workspaceId, actionId } = await params
    const actor = await requireActor()
    const { decision } = await parseBody(req, ResolveActionSchema)

    const action = await resolve(ResolveAction).execute({
      actor,
      workspaceId,
      actionId,
      decision,
    })

    return Response.json(
      { action: AskPresenter.toAgentAction(action) },
      { headers: { "Cache-Control": "private, no-store" } }
    )
  } catch (error) {
    return handleRouteError(error)
  }
}
