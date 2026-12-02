import { drizzle } from "drizzle-orm/node-postgres"
import { Pool } from "pg"
import { env } from "@/core/env"
import * as schema from "@/db/schema"

const createPool = () => {
  const pool = new Pool({
    connectionString: env.DATABASE_URL,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
    statement_timeout: 30_000,
  })

  // An idle client that drops (Postgres restart) emits here; with no listener the process crashes.
  // console, not the pino logger: pages load this module and pino's dev transport breaks there
  pool.on("error", (error) => {
    console.error("idle database client failed", error)
  })

  return pool
}

// Kept on globalThis so dev reloads reuse one pool instead of leaking a new one each time
const globalForDb = globalThis as { pool?: Pool }

export const pool = globalForDb.pool ?? createPool()

if (env.NODE_ENV !== "production") globalForDb.pool = pool

export const db = drizzle(pool, { schema })

export type TDb = typeof db
