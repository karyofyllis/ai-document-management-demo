import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { container } from "@/core/container"
import { requirePageActor } from "@/core/session"
import { AppError } from "@/domain/shared/app-error"
import { AuthShell } from "@/features/auth/components/auth-shell"
import { SignOutButton } from "@/features/auth/components/sign-out-button"
import { AcceptInvitationCard } from "@/features/workspaces/components/accept-invitation-card"
import { WorkspacePresenter } from "@/features/workspaces/lib/workspace.presenter"

const findInvitation = async (
  actor: Awaited<ReturnType<typeof requirePageActor>>,
  invitationId: string
) => {
  try {
    return await container.getInvitation.execute(actor, invitationId)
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
