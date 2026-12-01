import { AppError } from "@/domain/shared/app-error"

export { AppError } from "@/domain/shared/app-error"
export type { IAppErrorOptions, TAppErrorCode } from "@/domain/shared/app-error"

export const toHttpResponse = (error: unknown) => {
  if (!(error instanceof AppError)) {
    return Response.json(
      { error: { code: "INTERNAL", message: "Something went wrong" } },
      { status: 500 }
    )
  }

  const headers = new Headers()
  if (error.status === 429 && error.retryAfterSeconds !== undefined) {
    headers.set("Retry-After", String(Math.ceil(error.retryAfterSeconds)))
  }

  return Response.json(
    { error: { code: error.code, message: error.message } },
    { status: error.status, headers }
  )
}
