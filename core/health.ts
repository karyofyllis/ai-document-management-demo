import { sql } from "drizzle-orm"
import { db } from "@/infrastructure/db/client"
import { createRedis } from "@/infrastructure/redis/client"

export interface IHealth {
  ok: boolean
  db: boolean
  redis: boolean
}

const redis = createRedis()

export const checkHealth = async (): Promise<IHealth> => {
  const [dbResult, redisResult] = await Promise.allSettled([
    db.execute(sql`select 1`),
    redis.ping(),
  ])

  const isDbUp = dbResult.status === "fulfilled"
  const isRedisUp = redisResult.status === "fulfilled"

  return {
    ok: isDbUp && isRedisUp,
    db: isDbUp,
    redis: isRedisUp,
  }
}
