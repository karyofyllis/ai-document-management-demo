import { notFound } from "next/navigation"
import { container } from "@/core/container"
import { AppError } from "@/core/errors"
import { requirePageMember } from "@/core/session"
import { AskHeader } from "@/features/ask/components/ask-header"
import { AskPanel } from "@/features/ask/components/ask-panel"
import { AskPresenter } from "@/features/ask/lib/ask.presenter"

const loadConversation = async (
  ...args: Parameters<typeof container.getConversation.execute>
) => {
  try {
    return await container.getConversation.execute(...args)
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
  const conversation = await loadConversation(
    actor,
    workspaceId,
    conversationId
  )

  const { title, messages } = AskPresenter.toConversation(conversation)

  // Fill the screen below the top bar (3.5rem) and layout padding (2 x 1-1.5rem)
  return (
    <div className="flex h-[calc(100svh-5.5rem)] flex-col gap-4 md:h-[calc(100svh-6.5rem)]">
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
