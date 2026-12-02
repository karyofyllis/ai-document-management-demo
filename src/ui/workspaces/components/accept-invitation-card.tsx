"use client"

import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { toast } from "sonner"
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
  const router = useRouter()
  const [isRedirecting, startRedirect] = useTransition()
  const acceptMutation = useAcceptInvitationMutation()

  const inProgress = acceptMutation.isPending || isRedirecting

  const handleAccept = () => {
    acceptMutation.mutate(invitation.id, {
      onSuccess: ({ workspaceId }) => {
        startRedirect(() => {
          router.push(`/w/${workspaceId}`)
          router.refresh()
        })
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
