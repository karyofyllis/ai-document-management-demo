import { createEnv } from "@t3-oss/env-nextjs"
import { z } from "zod"

// Only place that reads process.env. No "server-only" here: the worker and
// drizzle-kit import this file too. t3-env blocks server vars on the client.
export const env = createEnv({
  shared: {
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
  },
  server: {
    APP_URL: z.url().default("http://localhost:3000"),

    DATABASE_URL: z.url(),
    REDIS_URL: z.url().default("redis://localhost:6379"),

    TIKA_URL: z.url().default("http://localhost:9998"),
    TIKA_TIMEOUT_MS: z.coerce.number().int().positive().default(120000),

    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.url().default("http://localhost:3000"),

    R2_ACCOUNT_ID: z.string().min(1),
    R2_ACCESS_KEY_ID: z.string().min(1),
    R2_SECRET_ACCESS_KEY: z.string().min(1),
    R2_BUCKET: z.string().default("docvault-dev"),
    UPLOAD_MAX_BYTES: z.coerce.number().int().positive().default(26214400),

    // Embeddings (worker, and query embeddings in Phase 5)
    OPENAI_API_KEY: z.string().min(1),
    // Required when CHAT_PROVIDER=anthropic (checked below)
    ANTHROPIC_API_KEY: z.string().optional(),
    EMBEDDING_MODEL: z.string().default("text-embedding-3-small"),
    // Must match the vector(1536) column in db/schema.ts
    EMBEDDING_DIMENSIONS: z.coerce.number().pipe(z.literal(1536)).default(1536),
    CHAT_PROVIDER: z.enum(["anthropic", "openai"]).default("anthropic"),
    CHAT_MODEL: z.string().default("claude-sonnet-5-5"),
    CHAT_TEMPERATURE: z.coerce.number().min(0).max(2).default(0.2),
    CHAT_MAX_TOKENS: z.coerce.number().int().positive().default(800),

    RATE_UPLOAD_CAPACITY: z.coerce.number().positive().default(10),
    RATE_UPLOAD_REFILL_PER_SEC: z.coerce.number().positive().default(0.17),
    RATE_ASK_TOKENS_CAPACITY: z.coerce.number().positive().default(100000),
    RATE_ASK_TOKENS_REFILL_PER_SEC: z.coerce.number().positive().default(50),

    WORKER_CONCURRENCY: z.coerce.number().int().positive().default(2),
    JOB_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
    RECONCILE_EVERY_MINUTES: z.coerce.number().int().positive().default(5),
    RECONCILE_STUCK_AFTER_MINUTES: z.coerce
      .number()
      .int()
      .positive()
      .default(15),

    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
  },
  client: {
    NEXT_PUBLIC_APP_NAME: z.string().default("DocVault"),
  },
  experimental__runtimeEnv: {
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
  },
  createFinalSchema: (shape, isServer) =>
    z.object(shape).superRefine((values, ctx) => {
      if (!isServer) return
      if (values.CHAT_PROVIDER === "anthropic" && !values.ANTHROPIC_API_KEY) {
        ctx.addIssue({
          code: "custom",
          path: ["ANTHROPIC_API_KEY"],
          message: "Required when CHAT_PROVIDER=anthropic",
        })
      }
    }),
  emptyStringAsUndefined: true,
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
})
