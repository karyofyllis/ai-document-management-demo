import { resolve } from "@/core/container"
import { ListDocuments } from "@/domain/documents/use-cases/list-documents.use-case"
import { AppError } from "@/core/errors"
import { handleRouteError } from "@/core/http"
import { requireActor } from "@/core/session"
import { DocumentPresenter } from "@/ui/documents/lib/document.presenter"
import { FolderIdQuerySchema } from "@/ui/documents/schemas/folder.schema"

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

    const documents = await resolve(ListDocuments).execute({
      actor,
      workspaceId,
      folderId: folderId.data,
    })

    return Response.json({ documents: documents.map(DocumentPresenter.toRow) })
  } catch (error) {
    return handleRouteError(error)
  }
}
