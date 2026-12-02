import { notFound } from "next/navigation"
import { resolve } from "@/core/container"
import { GetDocument } from "@/domain/documents/use-cases/get-document.use-case"
import { ListFolders } from "@/domain/documents/use-cases/list-folders.use-case"
import { AppError } from "@/core/errors"
import { requirePageMember } from "@/core/session"
import { hasMinRole } from "@/domain/workspaces/entities/member.entity"
import { FileViewer } from "@/ui/documents/components/file-viewer"
import { DocumentPresenter } from "@/ui/documents/lib/document.presenter"
import { FolderPresenter } from "@/ui/documents/lib/folder.presenter"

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
        resolve(GetDocument).execute({ actor, workspaceId, documentId }),
        resolve(ListFolders).execute({ actor, workspaceId }),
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
