import { container } from "@/core/container"
import { handleRouteError } from "@/core/http"
import { requireActor } from "@/core/session"
import { AskPresenter } from "@/features/ask/lib/ask.presenter"

type TParams = {
  params: Promise<{ workspaceId: string; conversationId: string }>
}

export async function GET(_req: Request, { params }: TParams) {
  try {
    const { workspaceId, conversationId } = await params
    const actor = await requireActor()
    const conversation = await container.getConversation.execute(
      actor,
      workspaceId,
      conversationId
    )

    return Response.json(AskPresenter.toConversation(conversation), {
      headers: { "Cache-Control": "private, no-store" },
    })
  } catch (error) {
    return handleRouteError(error)
  }
}

export async function DELETE(_req: Request, { params }: TParams) {
  try {
    const { workspaceId, conversationId } = await params
    const actor = await requireActor()

    await container.deleteConversation.execute(
      actor,
      workspaceId,
      conversationId
    )

    return new Response(null, { status: 204 })
  } catch (error) {
    return handleRouteError(error)
  }
}
