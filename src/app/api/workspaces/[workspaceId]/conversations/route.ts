import { resolve } from "@/core/container"
import { ListConversations } from "@/domain/ask/use-cases/list-conversations.use-case"
import { handleRouteError } from "@/core/http"
import { requireActor } from "@/core/session"
import { AskPresenter } from "@/ui/ask/lib/ask.presenter"

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { workspaceId } = await params
    const actor = await requireActor()
    const conversations = await resolve(ListConversations).execute({
      actor,
      workspaceId,
    })

    return Response.json(
      { conversations: conversations.map(AskPresenter.toConversationItem) },
      { headers: { "Cache-Control": "private, no-store" } }
    )
  } catch (error) {
    return handleRouteError(error)
  }
}
