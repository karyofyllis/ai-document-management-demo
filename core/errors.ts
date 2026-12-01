export type TAppErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "PAYLOAD_TOO_LARGE"
  | "RATE_LIMITED"
  | "INTERNAL"

export interface IAppErrorOptions {
  retryAfterSeconds?: number
  cause?: unknown
}

export class AppError extends Error {
  readonly code: TAppErrorCode
  readonly status: number
  readonly retryAfterSeconds?: number

  constructor(
    code: TAppErrorCode,
    status: number,
    message: string,
    options?: IAppErrorOptions
  ) {
    super(message, { cause: options?.cause })
    this.name = "AppError"
    this.code = code
    this.status = status
    this.retryAfterSeconds = options?.retryAfterSeconds
  }
}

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
