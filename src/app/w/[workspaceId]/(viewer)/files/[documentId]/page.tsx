import { notFound } from "next/navigation"
import { container } from "@/core/container"
import { AppError } from "@/core/errors"
import { requirePageMember } from "@/core/session"
import { hasMinRole } from "@/domain/workspaces/entities/member.entity"
import { FileViewer } from "@/features/documents/components/file-viewer"
import { DocumentPresenter } from "@/features/documents/lib/document.presenter"
import { FolderPresenter } from "@/features/documents/lib/folder.presenter"

export default async function FilePage({
  params,
}: {
  params: Promise<{ workspaceId: string; documentId: string }>
}) {
  const { workspaceId, documentId } = await params
  const { actor, member } = await requirePageMember(workspaceId, "viewer")

  const load = async () => {
    try {
      return await Promise.all([
        container.getDocument.execute(actor, workspaceId, documentId),
        container.listFolders.execute(actor, workspaceId),
      ])
    } catch (error) {
      if (error instanceof AppError && error.status === 404) notFound()

      throw error
    }
  }

  const [document, folders] = await load()

  const folderItems = folders.map(FolderPresenter.toItem)
  const crumbs = FolderPresenter.breadcrumbs(
    workspaceId,
    folderItems,
    document.folderId
  )

  return (
    <FileViewer
      workspaceId={workspaceId}
      document={DocumentPresenter.toRow(document)}
      crumbs={crumbs}
      initialFolders={folderItems}
      // UI hint only: MoveDocument enforces the same rule
      canMove={hasMinRole(member.role, "member")}
    />
  )
}
