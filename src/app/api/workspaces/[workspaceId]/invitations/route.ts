import { resolve } from "@/core/container"
import { InviteMember } from "@/domain/workspaces/use-cases/invite-member.use-case"
import { env } from "@/core/env"
import { handleRouteError, parseBody } from "@/core/http"
import { requireActor } from "@/core/session"
import { InviteMemberSchema } from "@/ui/workspaces/schemas/invite-member.schema"

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { workspaceId } = await params
    const actor = await requireActor()
    const input = await parseBody(req, InviteMemberSchema)
    const invitation = await resolve(InviteMember).execute({
      actor,
      workspaceId,
      request: input,
    })

    // No email sending: the inviter shares this link
    const url = new URL(`/invite/${invitation.id}`, env.APP_URL).toString()

    return Response.json({ invitation, url }, { status: 201 })
  } catch (error) {
    return handleRouteError(error)
  }
}
