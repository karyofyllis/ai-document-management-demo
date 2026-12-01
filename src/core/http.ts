import { z } from "zod"
import { AppError, toHttpResponse } from "@/core/errors"
import { logger } from "@/core/logger"

export const parseBody = async <T extends z.ZodType>(
  req: Request,
  schema: T
): Promise<z.infer<T>> => {
  const body = await req.json().catch(() => null)
  const result = schema.safeParse(body)

  if (!result.success) {
    const message = result.error.issues[0]?.message ?? "Invalid request"
    throw new AppError("BAD_REQUEST", 400, message)
  }

  return result.data
}

export const handleRouteError = (error: unknown) => {
  if (!(error instanceof AppError)) logger.error({ err: error }, "route error")

  return toHttpResponse(error)
}
