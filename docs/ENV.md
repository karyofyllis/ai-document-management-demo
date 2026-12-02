# Environment variables — how they work

Goal: one place to define, validate and document config; fail fast on startup; no `process.env`
scattered through the code.

## Files
- `.env.example` — committed. Every variable, grouped, with comments and safe defaults.
- `.env.local` — not committed. Your real values. `cp .env.example .env.local`.
- `src/core/env.ts` — the **only** place that reads `process.env`.

## core/env.ts
- Use `@t3-oss/env-nextjs` (or plain Zod) with two schemas:
  - `server`: secrets and server config (DATABASE_URL, R2_*, *_API_KEY, BETTER_AUTH_SECRET, …)
  - `client`: only `NEXT_PUBLIC_*`
- Coerce types (`z.coerce.number()`), set defaults, validate URLs and enums.
- Import `env` everywhere: `import { env } from "@/core/env"`. Never `process.env.X` elsewhere
  (lint rule `no-restricted-properties` on `process.env` outside `src/core/env.ts`).
- No `import "server-only"` in `src/core/env.ts`: the worker, drizzle-kit and the Better Auth CLI import
  it outside Next, where that package throws. t3-env already throws if a server var is read on the
  client. Put `import "server-only"` in Next-only server modules instead.
- Validation runs at import: a missing/invalid variable crashes `bun dev`, the worker or the build
  with a clear message.

## Worker and scripts
- The worker (`src/worker/index.ts`) and `drizzle.config.ts` load `.env.local` with
  `bun --env-file=.env.local` and import the same `src/core/env.ts` (server schema).
- drizzle-kit runs with `--bun` (see `db:*` scripts) so it sees those variables; plain `bunx`
  starts it under Node without them.
- A missing `--env-file` is ignored, so the same scripts work in Docker, where variables come from
  compose.

## Docker
- `docker-compose.yml` uses `env_file: .env.local` for `app`, `worker`, `migrate`, and overrides
  hostnames for the container network (`db`, `redis`, `tika`).
- Tika is configured by `docker/tika/tika-config.json` (OCR languages, PDF OCR strategy), not by env
  vars: Tika 4 ignores per-request `X-Tika-*` headers. After editing it: `docker compose build tika`.

## AI keys (Phase 3)
- `OPENAI_API_KEY` is **required**: the worker embeds chunks with `EMBEDDING_MODEL`, and Phase 5 embeds
  questions. The app and worker both refuse to start without it.
- Phase 5: `ANTHROPIC_API_KEY` is required while `CHAT_PROVIDER=anthropic` (the default); with
  `CHAT_PROVIDER=openai` the chat model uses `OPENAI_API_KEY`. `CHAT_MODEL`, `CHAT_TEMPERATURE` (0.2)
  and `CHAT_MAX_TOKENS` (800) configure the Ask answer. `CHAT_TEMPERATURE` applies to OpenAI only;
  Claude 5 models ignore it, so it is not sent.

## Rate limits (Phase 9a)
- Per-user token buckets in Redis (`src/infrastructure/redis/token-bucket.script.ts`). Empty bucket → 429
  with `Retry-After`.
- Uploads: `RATE_UPLOAD_CAPACITY` (10) requests, refilled at `RATE_UPLOAD_REFILL_PER_SEC` (0.17, one per ~6 s).
- Ask: `RATE_ASK_TOKENS_CAPACITY` (100000) model tokens, refilled at `RATE_ASK_TOKENS_REFILL_PER_SEC` (50).
  A question reserves (instructions + prompt + `CHAT_MAX_TOKENS`) × 6 agent steps, about 47k with 8
  sources, and gets back what it did not use when the answer ends. The capacity fits two asks in flight.
  A reservation above capacity is capped at the capacity.
- If Redis is down the limiter lets requests through (logged as a warning), so Ask has no spend limit
  during an outage.
- To try the 429 locally, set a small capacity (e.g. `RATE_ASK_TOKENS_CAPACITY=1000`), restart `next dev`
  and ask twice quickly: the first ask takes the whole (capped) bucket, the second gets the 429.

## Adding a variable (checklist)
1. Add it to the schema in `src/core/env.ts` (type, default).
2. Add it to `.env.example` in the right group with a comment.
3. Add it to your `.env.local`.
4. If Docker needs a different value (hostnames), override in `docker-compose.yml` `environment:`.

## Secrets and AI agents
- Local `.env.local` holds **development** values only (dev R2 bucket, dev API keys with low limits).
  Production secrets live only on the server / in the platform's secret store, never in the repo or on laptops.
- `.claude/settings.json` denies Claude Code reading or editing `.env`, `.env.local`, `.env.*.local`
  (and `printenv`/`cat .env`). The agent works from `.env.example` and `src/core/env.ts` only.
- Next step if needed: references instead of values (1Password CLI `op run`, Doppler, Infisical),
  so even a leaked file contains no real secrets.

## Production
- Real secrets come from the platform (secret manager / Vault), injected as env vars. Same schema
  validates them.

## R2 setup (Phase 2)
1. Cloudflare dashboard → R2 → create a bucket (e.g. `docvault-dev`). Leave public access **off**.
2. R2 → Manage API tokens → create a token with **Object Read & Write**, scoped to that bucket.
   Put the account id, access key id and secret in `.env.local` (`R2_*`). They are required.
3. Bucket → Settings → CORS policy (the browser PUTs straight to R2):
   ```json
   [
     {
       "AllowedOrigins": ["http://localhost:3000"],
       "AllowedMethods": ["PUT", "GET"],
       "AllowedHeaders": ["content-type"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```
   Add the production origin next to localhost when deploying.
