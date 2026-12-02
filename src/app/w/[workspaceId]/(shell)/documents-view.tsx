import { notFound } from "next/navigation"
import { container } from "@/core/container"
import { env } from "@/core/env"
import { AppError } from "@/core/errors"
import { requirePageMember } from "@/core/session"
import { hasMinRole } from "@/domain/workspaces/entities/member.entity"
import { DocumentsBrowser } from "@/features/documents/components/documents-browser"
import { DocumentPresenter } from "@/features/documents/lib/document.presenter"
import { FolderPresenter } from "@/features/documents/lib/folder.presenter"

export interface IDocumentsViewProps {
  workspaceId: string
  // null = workspace root
  folderId: string | null
}

// Shared by the root page and the folder page
export async function DocumentsView({
  workspaceId,
  folderId,
}: IDocumentsViewProps) {
  const { actor, member } = await requirePageMember(workspaceId, "viewer")

  const load = async () => {
    try {
      return await Promise.all([
        container.listFolders.execute(actor, workspaceId),
        container.listDocuments.execute(actor, workspaceId, folderId),
      ])
    } catch (error) {
      if (error instanceof AppError && error.status === 404) notFound()

      throw error
    }
  }

  const [folders, documents] = await load()

  // UI hint only: the use cases enforce the same rules
  const canAddToRoot = hasMinRole(member.role, "member")

  return (
    <DocumentsBrowser
      key={folderId ?? "root"}
      workspaceId={workspaceId}
      folderId={folderId}
      initialFolders={folders.map(FolderPresenter.toItem)}
      initialDocuments={documents.map(DocumentPresenter.toRow)}
      canAddToRoot={canAddToRoot}
      maxBytes={env.UPLOAD_MAX_BYTES}
    />
  )
}
