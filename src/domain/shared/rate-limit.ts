import { AppError } from "@/domain/shared/app-error"
import {
  IRateLimitInput,
  IRateLimiterGateway,
} from "@/domain/shared/ports/rate-limiter.gateway"

export const rateLimitKey = (bucket: "upload" | "ask", userId: string) => {
  return `rate:${bucket}:${userId}`
}

// The client only sees the message (not Retry-After), so it carries the wait
export const toRetryMessage = (retryAfterSeconds: number) => {
  const seconds = Math.max(1, Math.ceil(retryAfterSeconds))
  if (seconds < 60) {
    return `Too many requests. Try again in ${seconds} ${seconds === 1 ? "second" : "seconds"}`
  }

  const minutes = Math.ceil(seconds / 60)

  return `Too many requests. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}`
}

export const takeOrThrow = async (
  limiter: IRateLimiterGateway,
  input: IRateLimitInput
) => {
  const { allowed, retryAfterSeconds } = await limiter.take(input)
  if (allowed) return

  throw new AppError("RATE_LIMITED", 429, toRetryMessage(retryAfterSeconds), {
    retryAfterSeconds,
  })
}
