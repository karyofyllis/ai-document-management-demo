import { requirePageMember } from "@/core/session"
import { AskHeader } from "@/features/ask/components/ask-header"
import { AskPanel } from "@/features/ask/components/ask-panel"

export default async function AskPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>
}) {
  const { workspaceId } = await params
  await requirePageMember(workspaceId, "viewer")

  // A fresh id per visit, so "New chat" always remounts an empty panel
  const conversationId = crypto.randomUUID()

  // Fill the screen below the top bar (3.5rem) and layout padding (2 x 1-1.5rem)
  return (
    <div className="flex h-[calc(100svh-5.5rem)] flex-col gap-4 md:h-[calc(100svh-6.5rem)]">
      <AskHeader title="Ask" />

      <AskPanel
        key={conversationId}
        workspaceId={workspaceId}
        conversationId={conversationId}
        initialMessages={[]}
      />
    </div>
  )
}
