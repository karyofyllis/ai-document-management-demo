import { AppError } from "@/domain/shared/app-error"
import {
  IRateLimitInput,
  IRateLimiterGateway,
} from "@/domain/shared/ports/rate-limiter.gateway"

export const rateLimitKey = (bucket: "upload" | "ask", userId: string) => {
  return `rate:${bucket}:${userId}`
}

export const takeOrThrow = async (
  limiter: IRateLimiterGateway,
  input: IRateLimitInput
) => {
  const { allowed, retryAfterSeconds } = await limiter.take(input)
  if (allowed) return

  throw new AppError(
    "RATE_LIMITED",
    429,
    "Too many requests. Try again in a moment",
    { retryAfterSeconds }
  )
}
