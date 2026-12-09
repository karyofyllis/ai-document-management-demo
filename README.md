# DocVault

An AI-native document manager for teams. Upload contracts, policies, reports and scans; DocVault
extracts the text (with OCR), indexes it, and lets everyone ask questions and get **cited answers
from only the documents they are allowed to open**. The assistant can also organise files for
you: it suggests the change, you approve it.

A small but production-shaped system: auth, multi-tenancy, ACLs, object storage, a background
pipeline with OCR, hybrid RAG, streaming, rate limiting, usage tracking and an approval flow for
agent actions.

![Ask with citations](docs/screenshots/ask.png)

> Screenshots use a fictional company ("Halcyon Labs") with made-up documents and people.

## Features

- **Workspaces and roles**: email + password sign-in, workspaces (tenants) with owner, admin,
  member and viewer roles, invites by link.
- **Folders and sharing**: nested folders, each document or folder visible to the whole workspace
  or to selected people and roles. Access inherits from the folder.
- **Direct uploads**: PDF, DOCX and images up to 25 MB go straight from the browser to Cloudflare
  R2 through pre-signed URLs. Uploads are idempotent (idempotency key + SHA-256 per workspace).
- **Processing pipeline**: a BullMQ worker extracts text with Apache Tika (Tesseract OCR for
  scans), chunks it, creates embeddings and thumbnails. Status in the UI:
  `uploaded → extracting → embedding → ready | failed`. Retries, reconciliation, idempotent jobs.
- **Ask (RAG)**: hybrid search (pgvector + Postgres full-text, merged with RRF) over the chunks the
  user can read, streamed answer with numbered sources and page numbers, stop button, saved
  private conversations.
- **Agent tools with approval**: in Ask, the assistant can search, list folders and read document
  info on its own. Changes (create, rename, move) are only **proposed** as a card. Nothing changes
  until you approve, and approval re-checks your permissions.
- **Rate limiting**: Redis token bucket per user. Uploads count requests, asks count LLM tokens.
  `429` + `Retry-After`.
- **Usage dashboard**: tokens, cost and latency per model and per member.
- **Prompt-injection aware**: document text is always data, never instructions. It never reaches
  the system prompt and cannot trigger an action by itself.

## Screenshots

| | |
|---|---|
| ![Folder with thumbnails](docs/screenshots/folder.png) **Folders** with thumbnails and sharing | ![Agent action waiting for approval](docs/screenshots/agent.png) **Agent actions** wait for your approval |
| ![Document viewer](docs/screenshots/viewer.png) **Viewer** with details, download, share and move | ![Members and roles](docs/screenshots/members.png) **Members** and roles |
| ![Usage dashboard](docs/screenshots/usage.png) **Usage**: cost, tokens and latency | ![Dark mode](docs/screenshots/documents-dark.png) **Dark mode** |

<details>
<summary>Sign-in</summary>

![Sign in](docs/screenshots/sign-in.png)

</details>

## Tech stack

| Area | Choice |
|---|---|
| App | Next.js 16 (App Router), React 19, TypeScript, Bun |
| UI | shadcn/ui (Base UI), Tailwind CSS 4, Phosphor icons, TanStack Query + Table, React Hook Form + Zod |
| Auth | Better Auth (organization plugin for workspaces and roles) |
| Database | PostgreSQL 16 + pgvector, Drizzle ORM + drizzle-kit migrations |
| Storage | Cloudflare R2 (S3 API, pre-signed URLs) |
| Queue | BullMQ on Redis, separate worker process |
| Extraction | Apache Tika 4.2 + Tesseract OCR (Docker) |
| AI | Vercel AI SDK: OpenAI `text-embedding-3-small` for embeddings, Claude (or GPT) for chat |
| Tests | Vitest (unit), Cypress (end-to-end) |

## How it works

```
Browser ──(1) POST /uploads ─────────▶ Next.js API ──▶ Postgres (document: uploaded)
   │      ◀── pre-signed PUT URL ──┘
   ├──(2) PUT file ──────────────────▶ Cloudflare R2 (private bucket)
   └──(3) POST /uploads/:id/complete ─▶ API ──▶ BullMQ (Redis): process-document
                                                  │
                                    Worker ◀──────┘
                                      ├─ GET object from R2
                                      ├─ Tika → text (+ OCR for scans)
                                      └─ chunk → embed → chunks + vectors in Postgres → ready

Browser ──POST /ask (stream)──▶ auth → rate limit → allowed documents (ACL)
                                  → hybrid search (pgvector + tsvector, RRF) → top chunks
                                  → LLM + read-only tools → streamed answer + citations
                                  → write tools only propose → user approves in the UI
```

The code follows a clean architecture: `domain` (entities, use cases, ports), `infrastructure`
(Drizzle, R2, BullMQ, AI SDK adapters), `app` (routes and pages), `ui` (feature components, hooks,
presenters) and `worker`. Authorization lives in the use cases, and every tenant query filters by
`workspaceId`, including the vector search.

More detail in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/SCOPE.md](docs/SCOPE.md) and
[docs/PLAN.md](docs/PLAN.md).

## Getting started

### Requirements

- [Bun](https://bun.sh) and Docker
- A Cloudflare R2 bucket and API token (setup in [docs/ENV.md](docs/ENV.md))
- An OpenAI API key (embeddings) and an Anthropic or OpenAI key (chat)

### Run locally

```bash
bun install

# Postgres + pgvector, Redis and Tika
docker compose up -d db redis tika

# Configuration: fill in the secrets (R2, AI keys, BETTER_AUTH_SECRET)
cp .env.example .env.local

bun run db:migrate
bun run dev      # app on http://localhost:3000
bun run worker   # in a second terminal: processes uploads
```

Sign up, create a workspace, and upload a few documents. When they show as ready, ask a question.

To run everything in containers instead: `docker compose --profile app up --build`.

All configuration is validated at startup in `src/core/env.ts`. See [docs/ENV.md](docs/ENV.md)
for every variable.

## Scripts

| Command | What it does |
|---|---|
| `bun run dev` | Next.js dev server |
| `bun run worker` | Background worker (processing, reconciliation) |
| `bun run db:generate` / `db:migrate` | Create / apply Drizzle migrations |
| `bun run typecheck` | TypeScript (app + Cypress) |
| `bun run lint` | ESLint, including layer rules |
| `bun run knip` | Unused files, exports and dependencies |
| `bun run test` | Vitest unit tests |
| `bun run e2e` | Cypress end-to-end tests (needs the app and Docker services running) |
| `bun run evals` | Retrieval and answer quality evals |

## License

[MIT](LICENSE)
