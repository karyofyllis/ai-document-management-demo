import { container } from "@/core/container"
import { AppError } from "@/core/errors"
import { handleRouteError } from "@/core/http"
import { requireActor } from "@/core/session"
import { DocumentPresenter } from "@/features/documents/lib/document.presenter"
import { FolderIdQuerySchema } from "@/features/documents/schemas/folder.schema"

// ?folderId= lists one folder; without it, the workspace root
export async function GET(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { workspaceId } = await params
    const actor = await requireActor()
    const folderId = FolderIdQuerySchema.safeParse(
      new URL(req.url).searchParams.get("folderId")
    )
    if (!folderId.success) {
      throw new AppError("NOT_FOUND", 404, "Folder not found")
    }

    const documents = await container.listDocuments.execute(
      actor,
      workspaceId,
      folderId.data
    )

    return Response.json({ documents: documents.map(DocumentPresenter.toRow) })
  } catch (error) {
    return handleRouteError(error)
  }
}
