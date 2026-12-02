export interface IRateLimit {
  capacity: number
  refillPerSec: number
}

export interface IRateLimitInput {
  key: string
  cost: number
  limit: IRateLimit
}

export interface IRateLimitResult {
  allowed: boolean
  retryAfterSeconds: number
}

export interface IRateLimiterGateway {
  take(input: IRateLimitInput): Promise<IRateLimitResult>
  // Corrects a reservation without refusing: a negative cost gives tokens back
  adjust(input: IRateLimitInput): Promise<void>
}
