import { container } from "@/core/container"
import { handleRouteError } from "@/core/http"
import { requireActor } from "@/core/session"

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ invitationId: string }> }
) {
  try {
    const { invitationId } = await params
    const actor = await requireActor()
    const result = await container.acceptInvitation.execute(actor, invitationId)

    return Response.json(result)
  } catch (error) {
    return handleRouteError(error)
  }
}
