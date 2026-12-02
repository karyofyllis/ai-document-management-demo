// Token bucket in one atomic step. Uses Redis time so app clocks don't matter.
// ARGV: capacity, refill per second, cost, force (1 = apply even if short)
export const TOKEN_BUCKET_SCRIPT = `
local capacity = tonumber(ARGV[1])
local rate = tonumber(ARGV[2])
local cost = tonumber(ARGV[3])
local force = ARGV[4] == "1"

local time = redis.call("TIME")
local now = tonumber(time[1]) * 1000 + math.floor(tonumber(time[2]) / 1000)

local state = redis.call("HMGET", KEYS[1], "tokens", "ts")
local tokens = tonumber(state[1]) or capacity
local ts = tonumber(state[2]) or now

tokens = math.min(capacity, tokens + math.max(0, now - ts) / 1000 * rate)

local allowed = force or tokens >= cost
if allowed then tokens = math.min(capacity, tokens - cost) end

local fullInMs = math.ceil((capacity - tokens) / rate * 1000)
redis.call("HSET", KEYS[1], "tokens", tostring(tokens), "ts", now)
redis.call("PEXPIRE", KEYS[1], fullInMs + 60000)

local retryMs = 0
if not allowed then retryMs = math.ceil((cost - tokens) / rate * 1000) end

return { allowed and 1 or 0, retryMs }
`
