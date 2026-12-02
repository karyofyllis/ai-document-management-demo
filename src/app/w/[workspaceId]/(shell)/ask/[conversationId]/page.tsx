import { notFound } from "next/navigation"
import { resolve } from "@/core/container"
import {
  GetConversation,
  IGetConversationCommand,
} from "@/domain/ask/use-cases/get-conversation.use-case"
import { AppError } from "@/core/errors"
import { requirePageMember } from "@/core/session"
import { AskHeader } from "@/ui/ask/components/ask-header"
import { AskPanel } from "@/ui/ask/components/ask-panel"
import { AskPresenter } from "@/ui/ask/lib/ask.presenter"

const loadConversation = async (command: IGetConversationCommand) => {
  try {
    return await resolve(GetConversation).execute(command)
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound()

    throw error
  }
}

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ workspaceId: string; conversationId: string }>
}) {
  const { workspaceId, conversationId } = await params
  const { actor } = await requirePageMember(workspaceId, "viewer")
  const conversation = await loadConversation({
    actor,
    workspaceId,
    id: conversationId,
  })

  const { title, messages } = AskPresenter.toConversation(conversation)

  // Fill the screen below the top bar (4rem) and layout padding (2 x 1-1.5rem)
  return (
    <div className="flex h-[calc(100svh-6rem)] flex-col gap-4 md:h-[calc(100svh-7rem)]">
      <AskHeader title={title} />

      <AskPanel
        key={conversationId}
        workspaceId={workspaceId}
        conversationId={conversationId}
        initialMessages={messages}
      />
    </div>
  )
}
