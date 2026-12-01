import { requirePageMember } from "@/core/session"
import { AskPanel } from "@/features/ask/components/ask-panel"

export default async function AskPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>
}) {
  const { workspaceId } = await params
  await requirePageMember(workspaceId, "viewer")

  // Fill the screen below the header (3rem) and layout padding (2 x 1.5rem)
  return (
    <div className="flex h-[calc(100svh-6rem)] flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-xl font-semibold">Ask</h1>
        <p className="text-sm text-muted-foreground">
          Answers come only from documents you can access.
        </p>
      </div>

      <AskPanel workspaceId={workspaceId} />
    </div>
  )
}
