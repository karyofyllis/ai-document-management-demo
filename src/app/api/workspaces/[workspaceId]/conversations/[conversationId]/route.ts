import { resolve } from "@/core/container"
import { DeleteConversation } from "@/domain/ask/use-cases/delete-conversation.use-case"
import { GetConversation } from "@/domain/ask/use-cases/get-conversation.use-case"
import { handleRouteError } from "@/core/http"
import { requireActor } from "@/core/session"
import { AskPresenter } from "@/ui/ask/lib/ask.presenter"

type TParams = {
  params: Promise<{ workspaceId: string; conversationId: string }>
}

export async function GET(_req: Request, { params }: TParams) {
  try {
    const { workspaceId, conversationId } = await params
    const actor = await requireActor()
    const conversation = await resolve(GetConversation).execute({
      actor,
      workspaceId,
      id: conversationId,
    })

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

    await resolve(DeleteConversation).execute({
      actor,
      workspaceId,
      id: conversationId,
    })

    return new Response(null, { status: 204 })
  } catch (error) {
    return handleRouteError(error)
  }
}
