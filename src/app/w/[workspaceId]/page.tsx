import { container } from "@/core/container"
import { env } from "@/core/env"
import { requirePageMember } from "@/core/session"
import { hasMinRole } from "@/domain/workspaces/entities/member.entity"
import { DocumentDropzone } from "@/features/documents/components/document-dropzone"
import { DocumentsTable } from "@/features/documents/components/documents-table"
import { DocumentPresenter } from "@/features/documents/lib/document.presenter"

export default async function DocumentsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>
}) {
  const { workspaceId } = await params
  const { actor, member } = await requirePageMember(workspaceId, "viewer")
  const documents = await container.listDocuments.execute(actor, workspaceId)

  const rows = documents.map(DocumentPresenter.toRow)
  // UI hint only: RequestUpload enforces the same rule
  const canUpload = hasMinRole(member.role, "member")

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-xl font-semibold">Documents</h1>
        <p className="text-sm text-muted-foreground">
          Files are stored privately and processed for search.
        </p>
      </div>

      {canUpload && (
        <DocumentDropzone
          workspaceId={workspaceId}
          maxBytes={env.UPLOAD_MAX_BYTES}
        />
      )}

      <DocumentsTable workspaceId={workspaceId} initialDocuments={rows} />
    </div>
  )
}
