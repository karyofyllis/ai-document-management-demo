# DocVault — Scope

An internal, AI-native document management tool. A company (workspace) uploads documents;
members search them and ask questions, and get answers with citations, only from documents
they are allowed to see.

Goal of this project: a small but production-shaped system that exercises auth, multi-tenancy,
ACLs, object storage, background processing with OCR, RAG, streaming, rate limiting and
observability. Minimal UI, solid backend.

## In scope (MVP)

1. **Auth**: email + password (Better Auth). Workspaces (tenants) with roles: owner, admin, member, viewer.
2. **Upload**: PDF / images / DOCX up to 25 MB, direct to Cloudflare R2 with pre-signed URLs.
   Idempotent (client idempotency key + SHA-256 of the file per workspace).
3. **Processing pipeline** (background worker): text extraction with OCR (Apache Tika + Tesseract
   in Docker) → chunking → embeddings → stored in Postgres/pgvector. Status visible in the UI:
   `uploaded → extracting → embedding → ready | failed`.
4. **ACL**: document visibility `workspace` (all members) or `restricted` (explicit users/roles).
   Enforced in use cases and in vector search.
5. **Ask (RAG)**: question → hybrid search (vector + full-text) over allowed chunks → LLM answer,
   streamed, with citations (document + page/chunk). Stop button. Conversations are saved per
   user (private, not shared) and reopened from "Recent chats"; each question is still answered
   on its own.
6. **Rate limiting**: token bucket in Redis. Per user for uploads and asks; for asks, budget in
   LLM tokens (reserve before, reconcile after). 429 + Retry-After.
7. **Audit log**: who uploaded, viewed, downloaded, asked, changed permissions.

## Stretch (if time allows)

- Postgres Row-Level Security as defense in depth.
- Evals: 10 questions with expected sources; script reports retrieval hit-rate and answer score.
- Usage dashboard (tokens, cost, latency per workspace).
- Re-index a document; delete with cascade (R2 object, chunks, embeddings).

## Out of scope

- Real-time collaboration, versioning, sharing outside the workspace, SSO (mention as next step).
- Billing.

## Talking points for the interview

- Why pre-signed URLs (server never streams big files) + CORS on the bucket.
- Why a queue + worker (async, retries with backoff, failed jobs = DLQ, reconciliation cron,
  DB is the source of truth, idempotent workers).
- Why hybrid search, chunk size trade-offs, low temperature, citations.
- Multi-tenant isolation: `workspace_id` everywhere + ACL filter inside the vector query (+ RLS).
- Prompt injection: document text is data; the model has no tools that act.
- Token bucket by LLM tokens; provider limits; 429 + Retry-After.
