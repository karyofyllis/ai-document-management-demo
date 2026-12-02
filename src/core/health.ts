import { sql } from "drizzle-orm"
import { Redis } from "ioredis"
import { db } from "@/infrastructure/db/client"
import { createRedis } from "@/infrastructure/redis/client"

export interface IHealth {
  ok: boolean
  db: boolean
  redis: boolean
}

// Lazy and kept on globalThis: importing this module opens no connection, and dev reloads reuse it
const globalForHealth = globalThis as { healthRedis?: Redis }

const getRedis = () => {
  globalForHealth.healthRedis ??= createRedis()

  return globalForHealth.healthRedis
}

export const checkHealth = async (): Promise<IHealth> => {
  const [dbResult, redisResult] = await Promise.allSettled([
    db.execute(sql`select 1`),
    getRedis().ping(),
  ])

  const isDbUp = dbResult.status === "fulfilled"
  const isRedisUp = redisResult.status === "fulfilled"

  return {
    ok: isDbUp && isRedisUp,
    db: isDbUp,
    redis: isRedisUp,
  }
}
