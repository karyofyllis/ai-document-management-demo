import { resolve } from "@/core/container"
import { AcceptInvitation } from "@/domain/workspaces/use-cases/accept-invitation.use-case"
import { handleRouteError } from "@/core/http"
import { requireActor } from "@/core/session"

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ invitationId: string }> }
) {
  try {
    const { invitationId } = await params
    const actor = await requireActor()
    const result = await resolve(AcceptInvitation).execute({
      actor,
      invitationId,
    })

    return Response.json(result)
  } catch (error) {
    return handleRouteError(error)
  }
}
