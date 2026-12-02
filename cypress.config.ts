import "./cypress/load-env"
import { randomBytes, randomUUID } from "node:crypto"
import { defineConfig } from "cypress"
import pg from "pg"
import { E2E_EMAIL_DOMAIN } from "./cypress/support/constants"
import { env } from "./src/core/env"

export interface ISeedDocumentInput {
  workspaceId: string
  email: string
  title: string
}

export interface ISeedUsageInput {
  workspaceId: string
  email: string
}

const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 2 })

// A ready document straight in the database: no upload, no queue job and no
// embeddings, so nothing here spends AI credits
const seedDocument = async ({
  workspaceId,
  email,
  title,
}: ISeedDocumentInput) => {
  const id = randomUUID()
  const { rows } = await pool.query<{ id: string }>(
    `select id from "user" where email = $1`,
    [email]
  )
  if (!rows[0]) throw new Error(`No user with email ${email}`)

  await pool.query(
    `insert into documents
      (id, workspace_id, uploaded_by, title, mime_type, size_bytes, sha256, r2_key, status, page_count)
     values ($1, $2, $3, $4, 'application/pdf', 2048, $5, $6, 'ready', 1)`,
    [
      id,
      workspaceId,
      rows[0].id,
      title,
      randomBytes(32).toString("hex"),
      `ws/${workspaceId}/docs/${id}/${title}`,
    ]
  )

  return id
}

// llm_usage rows without calling a model: a chat by the user today and a
// worker embedding (no user) yesterday
const seedUsage = async ({ workspaceId, email }: ISeedUsageInput) => {
  await pool.query(
    `insert into llm_usage
      (workspace_id, user_id, kind, model, input_tokens, output_tokens, cost_usd, latency_ms, created_at)
     values
      ($1, (select id from "user" where email = $2), 'chat', 'claude-sonnet-5-5', 1000, 200, 0.25, 1200, now()),
      ($1, null, 'embed', 'text-embedding-3-small', 5000, 0, 0.0001, 300, now() - interval '1 day')`,
    [workspaceId, email]
  )

  return null
}

// Workspaces owned by e2e users go first: their documents point at the users
const cleanup = async () => {
  const pattern = `%@${E2E_EMAIL_DOMAIN}`

  await pool.query(
    `delete from organization where id in (
       select m.organization_id from member m
       join "user" u on u.id = m.user_id
       where u.email like $1 and m.role = 'owner'
     )`,
    [pattern]
  )
  await pool.query(`delete from "user" where email like $1`, [pattern])

  return null
}

export default defineConfig({
  e2e: {
    baseUrl: env.APP_URL,
    specPattern: "cypress/e2e/**/*.cy.ts",
    viewportWidth: 1440,
    viewportHeight: 900,
    video: false,
    setupNodeEvents(on) {
      on("task", {
        seedDocument,
        seedUsage,
        cleanup,
      })
    },
  },
})
