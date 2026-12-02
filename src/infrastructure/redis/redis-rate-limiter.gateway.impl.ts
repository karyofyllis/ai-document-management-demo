import { Redis } from "ioredis"
import {
  IRateLimitInput,
  IRateLimiterGateway,
  IRateLimitResult,
} from "@/domain/shared/ports/rate-limiter.gateway"
import { inject, injectable } from "@/domain/shared/di"
import { ILogger } from "@/domain/shared/ports/logger"
import { TOKENS } from "@/domain/shared/tokens"
import { createRedis } from "@/infrastructure/redis/client"
import { TOKEN_BUCKET_SCRIPT } from "@/infrastructure/redis/token-bucket.script"

@injectable()
export class RedisRateLimiterGateway implements IRateLimiterGateway {
  private redis?: Redis

  constructor(@inject(TOKENS.Logger) private readonly logger: ILogger) {}

  private getRedis() {
    this.redis ??= createRedis()
    return this.redis
  }

  private async run(input: IRateLimitInput, force: boolean) {
    const { key, limit } = input
    // A cost above capacity could never pass: cap it so the user is not locked out
    const cost = Math.min(input.cost, limit.capacity)

    const [allowed, retryMs] = (await this.getRedis().eval(
      TOKEN_BUCKET_SCRIPT,
      1,
      key,
      limit.capacity,
      limit.refillPerSec,
      cost,
      force ? 1 : 0
    )) as [number, number]

    return { allowed: allowed === 1, retryAfterSeconds: retryMs / 1000 }
  }

  // Fail open: a Redis outage must not take uploads and Ask down
  async take(input: IRateLimitInput): Promise<IRateLimitResult> {
    try {
      return await this.run(input, false)
    } catch (error) {
      this.logger.warn("rate limiter unavailable, allowing request", {
        key: input.key,
        error,
      })
      return { allowed: true, retryAfterSeconds: 0 }
    }
  }

  async adjust(input: IRateLimitInput) {
    await this.run(input, true).catch((error) => {
      this.logger.warn("rate limiter unavailable, adjustment skipped", {
        key: input.key,
        error,
      })
    })
  }
}
