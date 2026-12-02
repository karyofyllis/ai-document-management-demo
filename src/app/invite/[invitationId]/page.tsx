import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card"
import { resolve } from "@/core/container"
import { GetInvitation } from "@/domain/workspaces/use-cases/get-invitation.use-case"
import { requirePageActor } from "@/core/session"
import { AppError } from "@/domain/shared/app-error"
import { AuthShell } from "@/ui/auth/components/auth-shell"
import { SignOutButton } from "@/ui/auth/components/sign-out-button"
import { AcceptInvitationCard } from "@/ui/workspaces/components/accept-invitation-card"
import { WorkspacePresenter } from "@/ui/workspaces/lib/workspace.presenter"

const findInvitation = async (
  actor: Awaited<ReturnType<typeof requirePageActor>>,
  invitationId: string
) => {
  try {
    return await resolve(GetInvitation).execute({ actor, invitationId })
  } catch (error) {
    if (error instanceof AppError && error.status === 404) return null
    throw error
  }
}

export default async function InvitePage({
  params,
}: {
  params: Promise<{ invitationId: string }>
}) {
  const { invitationId } = await params
  const actor = await requirePageActor(`/invite/${invitationId}`)
  const invitation = await findInvitation(actor, invitationId)

  return (
    <AuthShell>
      {invitation && (
        <AcceptInvitationCard
          invitation={WorkspacePresenter.toInvitationView(invitation)}
        />
      )}
      {!invitation && (
        <Card className="w-full max-w-sm">
          <CardHeader>
            <CardTitle>Invitation not found</CardTitle>
            <CardDescription>
              It may have expired or been used, or it was sent to another email.
              You are signed in as {actor.email}.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <SignOutButton />
          </CardFooter>
        </Card>
      )}
    </AuthShell>
  )
}
