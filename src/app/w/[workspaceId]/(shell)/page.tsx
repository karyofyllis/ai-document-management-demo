import { DocumentsView } from "@/app/w/[workspaceId]/(shell)/documents-view"

export default async function DocumentsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>
}) {
  const { workspaceId } = await params

  return <DocumentsView workspaceId={workspaceId} folderId={null} />
}
