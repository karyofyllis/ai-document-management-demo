import { DocumentsView } from "@/app/w/[workspaceId]/(shell)/documents-view"

export default async function FolderPage({
  params,
}: {
  params: Promise<{ workspaceId: string; folderId: string }>
}) {
  const { workspaceId, folderId } = await params

  return <DocumentsView workspaceId={workspaceId} folderId={folderId} />
}
