"use client"

import { toast } from "sonner"
import { useRedirect } from "@/shared/hooks/use-redirect"
import { Button } from "@/shared/components/ui/button"
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card"
import { TInvitationView } from "@/ui/workspaces/data/types"
import { useAcceptInvitationMutation } from "@/ui/workspaces/hooks/use-accept-invitation-mutation"

export interface IAcceptInvitationCardProps {
  invitation: TInvitationView
}

export function AcceptInvitationCard({
  invitation,
}: IAcceptInvitationCardProps) {
  const { isRedirecting, redirectTo } = useRedirect()
  const acceptMutation = useAcceptInvitationMutation()

  const inProgress = acceptMutation.isPending || isRedirecting

  const handleAccept = () => {
    acceptMutation.mutate(invitation.id, {
      onSuccess: ({ workspaceId }) => {
        redirectTo(`/w/${workspaceId}`)
      },
      onError: (error) => {
        toast.error(error.message)
      },
    })
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Join {invitation.workspaceName}</CardTitle>
        <CardDescription>
          You were invited as {invitation.roleLabel}. The invitation expires on{" "}
          {invitation.expiresLabel}.
        </CardDescription>
      </CardHeader>
      <CardFooter>
        <Button className="w-full" disabled={inProgress} onClick={handleAccept}>
          {inProgress ? "Joining..." : "Accept invitation"}
        </Button>
      </CardFooter>
    </Card>
  )
}
