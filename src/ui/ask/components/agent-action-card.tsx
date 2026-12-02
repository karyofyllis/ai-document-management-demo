"use client"

import {
  CheckCircleIcon,
  ClockIcon,
  FileTextIcon,
  FolderSimpleIcon,
  MinusCircleIcon,
  SpinnerGapIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react"
import { useEffect, useState } from "react"
import { Button } from "@/shared/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card"
import { TActionCardTone, TAgentActionView } from "@/ui/ask/data/types"
import { useResolveActionMutation } from "@/ui/ask/hooks/use-resolve-action-mutation"
import { AskPresenter } from "@/ui/ask/lib/ask.presenter"

const TONE_ICONS: Record<TActionCardTone, React.ReactNode> = {
  waiting: <ClockIcon weight="duotone" className="text-primary" />,
  working: <SpinnerGapIcon className="animate-spin text-muted-foreground" />,
  done: <CheckCircleIcon weight="fill" className="text-primary" />,
  problem: <WarningCircleIcon weight="fill" className="text-destructive" />,
  closed: <MinusCircleIcon className="text-muted-foreground" />,
}

export interface IAgentActionCardProps {
  workspaceId: string
  action: TAgentActionView
}

export function AgentActionCard({
  workspaceId,
  action,
}: IAgentActionCardProps) {
  const [current, setCurrent] = useState(action)
  const [now, setNow] = useState(() => Date.now())
  const resolveMutation = useResolveActionMutation(workspaceId)

  const inProgress = resolveMutation.isPending
  const state = AskPresenter.toActionCardState(current, now)
  const errorMessage = resolveMutation.error?.message ?? null
  const hasItemList = current.items.length > 1

  const handleResolve = (decision: "approve" | "reject") => {
    resolveMutation.mutate(
      { actionId: current.id, decision },
      {
        onSuccess: (response) => setCurrent(response.action),
        onSettled: () => setNow(Date.now()),
      }
    )
  }

  const handleApprove = () => handleResolve("approve")

  const handleReject = () => handleResolve("reject")

  // The card turns to expired on its own while it is open
  useEffect(() => {
    if (!state.canResolve) return

    const timeout = setTimeout(
      () => setNow(Date.now()),
      current.expiresAt - now + 100
    )

    return () => clearTimeout(timeout)
  }, [state.canResolve, current.expiresAt, now])

  return (
    <Card
      size="sm"
      className="gap-3"
      role="group"
      aria-label={`Suggested change: ${current.summary}`}
      data-testid="agent-action"
    >
      <CardHeader>
        <CardTitle className="flex items-start gap-2 leading-snug">
          <span className="mt-0.5 shrink-0">{TONE_ICONS[state.tone]}</span>
          <span>{current.summary}</span>
        </CardTitle>
        <CardDescription className="pl-6">{state.label}</CardDescription>
      </CardHeader>

      {hasItemList && (
        <CardContent className="pl-10">
          <ul className="flex flex-col gap-1 text-sm">
            {current.items.map((item, index) => (
              <li key={index} className="flex items-center gap-2">
                {item.type === "folder" && (
                  <FolderSimpleIcon weight="fill" className="text-folder" />
                )}
                {item.type === "document" && (
                  <FileTextIcon weight="duotone" className="text-file-doc" />
                )}
                <span className="truncate">{item.name}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      )}

      {current.failures.length > 0 && (
        <CardContent className="pl-10">
          <ul className="flex flex-col gap-1 text-sm text-destructive">
            {current.failures.map((f, index) => (
              <li key={index}>
                {f.name}: {f.error}
              </li>
            ))}
          </ul>
        </CardContent>
      )}

      {errorMessage && (
        <CardContent className="pl-10">
          <p className="text-sm text-destructive">{errorMessage}</p>
        </CardContent>
      )}

      {state.canResolve && (
        <CardFooter className="gap-2 pl-10">
          <Button size="sm" onClick={handleApprove} disabled={inProgress}>
            {inProgress ? "Working..." : "Approve"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={handleReject}
            disabled={inProgress}
          >
            Reject
          </Button>
        </CardFooter>
      )}
    </Card>
  )
}
