import { Redis } from "ioredis"
import { env } from "@/core/env"

// BullMQ requires maxRetriesPerRequest: null on its connections
export const createRedis = () => {
  return new Redis(env.REDIS_URL, { maxRetriesPerRequest: null })
}
