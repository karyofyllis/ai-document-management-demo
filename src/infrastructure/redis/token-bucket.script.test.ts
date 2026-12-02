import { Redis } from "ioredis"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { TOKEN_BUCKET_SCRIPT } from "@/infrastructure/redis/token-bucket.script"

// Runs against the local docker Redis; skipped when it is not up
const redis = new Redis("redis://localhost:6379", {
  lazyConnect: true,
  maxRetriesPerRequest: 0,
  retryStrategy: () => null,
})
const isRedisUp = await redis
  .connect()
  .then(() => true)
  .catch(() => false)

const KEY = "test:token-bucket"

const run = async (cost: number, force = false, capacity = 10, rate = 1) => {
  const [allowed, retryMs] = (await redis.eval(
    TOKEN_BUCKET_SCRIPT,
    1,
    KEY,
    capacity,
    rate,
    cost,
    force ? 1 : 0
  )) as [number, number]

  return { allowed: allowed === 1, retryMs }
}

const tokens = async () => Number(await redis.hget(KEY, "tokens"))

describe.skipIf(!isRedisUp)("token bucket script", () => {
  beforeEach(async () => {
    await redis.del(KEY)
  })

  afterAll(async () => {
    await redis.del(KEY)
    redis.disconnect()
  })

  it("starts full and takes until empty", async () => {
    expect((await run(4)).allowed).toBe(true)
    expect((await run(6)).allowed).toBe(true)

    const refused = await run(3)

    expect(refused.allowed).toBe(false)
    // About 3 s at 1 token per second (a few ms may have refilled)
    expect(refused.retryMs).toBeGreaterThan(2_900)
    expect(refused.retryMs).toBeLessThanOrEqual(3_000)
  })

  it("does not take anything when it refuses", async () => {
    await run(8)
    await run(5)

    expect(await tokens()).toBeGreaterThanOrEqual(2)
  })

  it("forced costs can go negative and refunds stop at capacity", async () => {
    await run(10)
    await run(5, true)

    expect(await tokens()).toBeLessThan(-4.9)

    await run(-100, true)

    expect(await tokens()).toBe(10)
  })

  it("sets an expiry so idle buckets disappear", async () => {
    await run(1)

    expect(await redis.pttl(KEY)).toBeGreaterThan(0)
  })
})
