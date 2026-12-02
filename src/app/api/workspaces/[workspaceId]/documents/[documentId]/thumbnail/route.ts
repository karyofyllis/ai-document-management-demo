import { resolve } from "@/core/container"
import { GetThumbnail } from "@/domain/documents/use-cases/get-thumbnail.use-case"
import { handleRouteError } from "@/core/http"
import { requireActor } from "@/core/session"

// Revalidate every time (a cheap 304 via ETag): access may have been revoked
const CACHE_CONTROL = "private, no-cache"

export async function GET(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string; documentId: string }> }
) {
  try {
    const { workspaceId, documentId } = await params
    const actor = await requireActor()
    const thumbnail = await resolve(GetThumbnail).execute({
      actor,
      workspaceId,
      documentId,
    })

    const etag = `"${thumbnail.version}"`

    if (req.headers.get("if-none-match") === etag) {
      return new Response(null, {
        status: 304,
        headers: { ETag: etag, "Cache-Control": CACHE_CONTROL },
      })
    }

    const bytes = await thumbnail.read()

    return new Response(Buffer.from(bytes), {
      headers: {
        "Content-Type": thumbnail.contentType,
        "Cache-Control": CACHE_CONTROL,
        ETag: etag,
        "X-Content-Type-Options": "nosniff",
      },
    })
  } catch (error) {
    return handleRouteError(error)
  }
}
