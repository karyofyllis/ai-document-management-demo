import { Redis } from "ioredis"
import { env } from "@/core/env"

// BullMQ Workers block on Redis and require maxRetriesPerRequest: null
export const createWorkerRedis = () => {
  return new Redis(env.REDIS_URL, { maxRetriesPerRequest: null })
}

// Producers and health checks: fail fast while Redis is down instead of queueing forever
export const createRedis = () => {
  return new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: 1,
    connectTimeout: 5_000,
    commandTimeout: 5_000,
  })
}
