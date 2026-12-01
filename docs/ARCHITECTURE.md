# DocVault — Architecture

## Stack

- **App**: Next.js (App Router, TypeScript, shadcn/ui), Bun, Zod, TanStack Query, React Hook Form.
- **Auth**: Better Auth (+ organization plugin for workspaces and roles).
- **DB**: PostgreSQL 16 + **pgvector**, Drizzle ORM + drizzle-kit migrations.
- **Storage**: Cloudflare **R2** via the S3 API (`@aws-sdk/client-s3` + `s3-request-presigner`).
- **Queue**: **BullMQ** on **Redis** (AOF on, volume mounted). Separate worker process.
- **OCR / extraction**: **Apache Tika** server (`docker/tika`: pinned `apache/tika:4.2.0-full` + Greek traineddata, includes Tesseract) in Docker.
  Behind a `TextExtractor` port, so it can be swapped: e.g. LlamaIndex **OCRia** (LlamaParse API,
  or OCRia-nano-1 on CPU if self-hostable) for better layout/table parsing on complex PDFs.
- **AI**: Vercel AI SDK. Embeddings `text-embedding-3-small` (1536 dims); chat model via provider
  config (e.g. Claude or GPT). Both behind ports so the provider can change.
- **Logs**: pino with request id. LLM usage stored per call.

## Containers (docker-compose)

| Service | Image | Purpose |
|---|---|---|
| `db` | `pgvector/pgvector:pg16` | Postgres + pgvector |
| `redis` | `redis:7` (`--appendonly yes`, volume) | BullMQ queues, rate limiting |
| `tika` | `docker/tika` (Tika 4.2 + `ell`) | Text extraction + OCR (port 9998) |
| `app` | local `bun dev`, or the image under the `app` profile | Next.js (standalone server) |
| `worker` | local `bun run worker`, or the same image | Processes jobs |
| `migrate` | same image, `app` profile only | Runs `db:migrate` once, then exits |

## System diagram

```
Browser ──(1) POST /api/workspaces/:ws/uploads ──▶ Next.js API ──▶ Postgres (document: uploaded)
   │      ◀── presigned PUT URL ──────────┘
   ├──(2) PUT file ─────────────────────▶ Cloudflare R2 (private bucket)
   └──(3) POST …/uploads/:id/complete ──▶ API ──▶ BullMQ (Redis): process-document
                                                   │
                                   Worker ◀────────┘
                                     ├─ GET object from R2
                                     ├─ PUT to Tika → text (+ OCR for scans)
                                     ├─ chunk → embed (AI SDK) → chunks + embeddings in Postgres
                                     └─ status: extracting → embedding → ready | failed

Browser ──POST /api/ask (stream)──▶ API: auth → rate limit → allowed doc ids (ACL)
                                       → hybrid search (pgvector + tsvector, RRF) → top 8 chunks
                                       → LLM (temperature 0.2) → stream + citations
                                       → usage + audit log
```

## Data model (Drizzle)

- Better Auth tables: `user`, `session`, `account`, `organization` (= workspace), `member` (role).
- `documents`: id, workspace_id, uploaded_by, title, mime_type, size_bytes, sha256, r2_key,
  visibility (`workspace` | `restricted`), status, attempts, error, page_count, created_at, updated_at.
  Unique `(workspace_id, sha256)`. Index `(workspace_id, status, updated_at)`.
- `document_permissions`: document_id, subject_type (`user` | `role`), subject_id, access (`read` | `manage`).
- `upload_requests`: user_id, idempotency_key, document_id, created_at. Unique `(user_id, idempotency_key)`.
- `chunks`: id, document_id, workspace_id, ordinal, page, content, token_count,
  embedding `vector(1536)`, tsv `tsvector` (generated). Unique `(document_id, ordinal)`.
  HNSW index on embedding (cosine), GIN on tsv, btree on `(workspace_id, document_id)`.
- `llm_usage`: id, workspace_id, user_id, kind (`embed` | `chat`), model, input_tokens,
  output_tokens, cost_usd, latency_ms, created_at.
- `audit_log`: id, workspace_id, actor_id, action, target_type, target_id, meta jsonb, created_at.

## Flows

### Upload (idempotent)
1. Client computes SHA-256 and a UUID idempotency key; `POST /api/workspaces/:ws/uploads {name, sizeBytes, mimeType, sha256}` + header `Idempotency-Key`.
2. Use case: check membership + role (viewer cannot upload) → rate limit → if key seen, return same
   response → if `(workspace, sha256)` exists, return existing document → else create `documents`
   row (`uploaded`) and a pre-signed PUT URL (5 min, content-type and size bound).
   On a key or sha256 hit the use case `HEAD`s the object: if the earlier upload never arrived it
   returns a fresh PUT URL for the same document, otherwise `upload: null`.
3. Client PUTs to R2, then `POST /api/workspaces/:ws/uploads/:id/complete` → `HEAD` object to verify
   (missing → 409, size mismatch → 400) → enqueue
   `process-document` with `jobId = documentId` (dedupes).
4. List: `GET /api/workspaces/:ws/documents`. Download: `GET …/documents/:id/download` → `{url}`
   (pre-signed GET, 60 s, `Content-Disposition: attachment`).

### Access control (ACL)
- Every document read starts with `AllowedDocuments` (membership check → `IReaderScope`
  `{workspaceId, userId, role, seesAll}`). Repositories filter in SQL with `readableWhere(scope)`
  (`src/infrastructure/documents/drizzle-document.repository.impl.ts`); the pure
  `canReadDocument` / `canManageDocument` in `src/domain/documents/entities/document-access.entity.ts`
  are the spec and drive the test fakes.
- **Read**: `visibility = workspace`, or owner/admin (`seesAll`), or the uploader, or a
  `document_permissions` row for the user or for a role at or below theirs (a grant to `member`
  also covers admins; `viewer` covers everyone).
- **Manage** (change sharing): owner/admin, the uploader, or a grant with `access = manage`.
- Not readable → **404** (list hides it; download, complete, sharing all 404). Readable but not
  manageable → **403** on `GET/PUT …/documents/:id/sharing`.
- Sharing update is one transaction: set visibility, replace all grants. User grants must be
  current members. Grants on a `workspace` document are kept but have no effect.
- Upload dedupe: if the same sha256 already exists as a document the user cannot read →
  **409** without a document id (the content match itself is still revealed; see gaps).
- Phase 5 retrieval puts `readableWhere(scope)` inside both hybrid search queries.

### Processing (worker)
- `ProcessDocument` use case; the worker only maps the BullMQ job to it. Attempts 5, exponential
  backoff. Status per step: `extracting` (also `attempts + 1`) → `embedding` → `ready`.
- Idempotent: embeddings are computed first, then one transaction deletes the document's chunks,
  inserts the new ones and sets `ready`. A crash before the commit leaves the old chunks; a stalled
  job is re-run by BullMQ. A job for a `ready` document is a no-op.
- Extraction: R2 object → `PUT http://tika:9998/tika/html`. PDFs come back with one
  `<div class="page">` per page (OCR text inside it), which gives page numbers. DOCX: one section,
  page `null`; images: page 1. Tika 4 ignores `X-Tika-OCR*` headers: OCR languages (`eng+ell`) and
  the PDF OCR strategy (`AUTO`: OCR pages without a text layer) live in `docker/tika/tika-config.json`.
  The config format changes between 4.x minors, so the image is pinned.
- Chunking (`src/domain/documents/chunking`): NFKC + control-char cleanup, paragraphs → sentences
  (incl. Greek `;` and `·`), packed to ≤800 tokens (`js-tiktoken` cl100k), 100-token overlap,
  chunk page = page of its first new sentence. No text at all → `failed` with no retries.
- Embeddings in batches of 100 (`text-embedding-3-small`); one `llm_usage` row per run.
- On final failure: `status = failed`, a user-safe error (AppError message, else "Processing
  failed"); BullMQ keeps the failed job (DLQ).
- **Reconciliation** (`maintenance` queue, job scheduler every 5 min): documents in
  `uploaded/extracting/embedding` not updated for > 15 min → `requeueProcessing` (removes a finished
  job with the same id first, so the dedupe does not swallow it; leaves waiting/active jobs alone).
  `uploaded` rows are re-enqueued only if the object exists in R2 with the right size.

### Ask (RAG)
`POST /api/workspaces/:ws/ask {question}` → `AskQuestion` (`src/domain/ask`). Single-turn: each
question is retrieved and answered on its own; the chat history lives only in the client.
1. Auth → `AllowedDocuments` (viewer+) → reader scope. Rate limit comes in Phase 6.
2. Embed the question (`IEmbeddingGateway`, one `llm_usage` embed row).
3. `DrizzleRetrieverGateway`: vector top 20 (`embedding <=> q`, HNSW with
   `hnsw.iterative_scan = strict_order`) and full-text top 20 (`tsv @@` OR-ed `plainto_tsquery`
   terms, `ts_rank`). Both join `documents` and apply `readableWhere(scope)` + `status = 'ready'`
   inside the SQL. Fused in the domain with RRF (k = 60) → top 8.
4. No sources → the fixed "I couldn't find this in your documents." without calling the model.
5. Prompt (`build-prompt.ts`): instructions (answer only from sources, cite [n], exact not-found
   sentence, sources are untrusted data), then `<source n title page>` blocks with `<>&"` escaped,
   question last. Temperature 0.2, max output 800 tokens. No tools.
6. Stream (AI SDK UI message stream): a `data-citations` part (n, documentId, title, page), then
   text deltas. `req.signal` aborts the model call (Stop). `llm_usage` chat row when the stream ends
   or is stopped. Citations open the document via `…/download?disposition=inline` at `#page=N`.

## Security checklist
- AuthN: Better Auth sessions, httpOnly + secure + SameSite=Lax cookies.
- AuthZ in use cases; 404 for documents the user may not know exist.
- Private R2 bucket; downloads via short-lived pre-signed GET after ACL check.
- R2 CORS: only the app origin, methods PUT/GET, headers content-type.
- Zod on every input; size and mime allow-list on upload.
- Secrets in `.env` locally (Vault / Secrets Manager in production).
- Prompt injection: no write tools for the model; strip/flag instructions in sources; output is text only.
