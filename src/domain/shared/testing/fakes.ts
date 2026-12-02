import { ILogger } from "@/domain/shared/ports/logger"
import {
  IRateLimitInput,
  IRateLimiterGateway,
} from "@/domain/shared/ports/rate-limiter.gateway"

// Allows everything unless a test sets `retryAfterSeconds`; records every call
export class FakeRateLimiter implements IRateLimiterGateway {
  takes: IRateLimitInput[] = []
  adjustments: IRateLimitInput[] = []
  retryAfterSeconds: number | null = null

  async take(input: IRateLimitInput) {
    this.takes.push(input)

    if (this.retryAfterSeconds !== null) {
      return { allowed: false, retryAfterSeconds: this.retryAfterSeconds }
    }

    return { allowed: true, retryAfterSeconds: 0 }
  }

  async adjust(input: IRateLimitInput) {
    this.adjustments.push(input)
  }

  // Tokens still held for a key after the reservation and its corrections
  balance(key: string) {
    const sum = (list: IRateLimitInput[]) =>
      list.filter((i) => i.key === key).reduce((total, i) => total + i.cost, 0)

    return sum(this.takes) + sum(this.adjustments)
  }
}

export class FakeLogger implements ILogger {
  warnings: { message: string; context?: Record<string, unknown> }[] = []
  errors: { message: string; context?: Record<string, unknown> }[] = []

  warn(message: string, context?: Record<string, unknown>) {
    this.warnings.push({ message, context })
  }

  error(message: string, context?: Record<string, unknown>) {
    this.errors.push({ message, context })
  }
}
