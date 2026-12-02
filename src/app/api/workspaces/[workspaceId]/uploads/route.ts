import { resolve } from "@/core/container"
import { RequestUpload } from "@/domain/documents/use-cases/request-upload.use-case"
import { AppError } from "@/core/errors"
import { handleRouteError, parseBody } from "@/core/http"
import { requireActor } from "@/core/session"
import {
  IdempotencyKeySchema,
  RequestUploadSchema,
} from "@/ui/documents/schemas/request-upload.schema"

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { workspaceId } = await params
    const actor = await requireActor()

    const key = IdempotencyKeySchema.safeParse(
      req.headers.get("Idempotency-Key") ?? undefined
    )
    if (!key.success) {
      throw new AppError("BAD_REQUEST", 400, key.error.issues[0].message)
    }

    const input = await parseBody(req, RequestUploadSchema)
    const { document, upload, deduplicated } = await resolve(
      RequestUpload
    ).execute({ actor, workspaceId, request: input, idempotencyKey: key.data })

    return Response.json(
      {
        documentId: document.id,
        status: document.status,
        upload,
        deduplicated,
      },
      { status: deduplicated ? 200 : 201 }
    )
  } catch (error) {
    return handleRouteError(error)
  }
}
