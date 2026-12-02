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

export interface ISeedAgentAction {
  kind: "create_folder" | "rename_folder" | "rename_document" | "move_items"
  args: Record<string, unknown>
  summary: string
  items: { type: "folder" | "document"; name: string }[]
  // Defaults: pending, expiring in 10 minutes
  status?: "pending" | "failed"
  result?: Record<string, unknown>
  expiresInMinutes?: number
}

export interface ISeedAgentActionsInput {
  workspaceId: string
  email: string
  actions: ISeedAgentAction[]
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

// A saved chat with one answered turn and its suggested changes, as if the
// assistant had proposed them: no model call
const seedAgentActions = async ({
  workspaceId,
  email,
  actions,
}: ISeedAgentActionsInput) => {
  const { rows } = await pool.query<{ id: string }>(
    `select id from "user" where email = $1`,
    [email]
  )
  if (!rows[0]) throw new Error(`No user with email ${email}`)

  const userId = rows[0].id
  const conversationId = randomUUID()
  const turnId = randomUUID()

  await pool.query(
    `insert into conversations (id, workspace_id, user_id, title) values ($1, $2, $3, 'Tidy my files')`,
    [conversationId, workspaceId, userId]
  )
  await pool.query(
    `insert into conversation_turns (id, conversation_id, workspace_id, client_message_id, question, answer, status)
     values ($1, $2, $3, 'm-1', 'Tidy my files', 'I suggested some changes. Approve them below.', 'complete')`,
    [turnId, conversationId, workspaceId]
  )

  const actionIds: string[] = []

  for (const action of actions) {
    const { rows: inserted } = await pool.query<{ id: string }>(
      `insert into agent_actions
        (workspace_id, user_id, conversation_id, turn_id, kind, args, summary, status, result, expires_at, resolved_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8::agent_action_status, $9,
         now() + ($10 || ' minutes')::interval,
         case when $8::text = 'pending' then null else now() end)
       returning id`,
      [
        workspaceId,
        userId,
        conversationId,
        turnId,
        action.kind,
        JSON.stringify(action.args),
        JSON.stringify({ text: action.summary, items: action.items }),
        action.status ?? "pending",
        action.result ? JSON.stringify(action.result) : null,
        String(action.expiresInMinutes ?? 10),
      ]
    )
    actionIds.push(inserted[0].id)
  }

  return { conversationId, actionIds }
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
        seedAgentActions,
        cleanup,
      })
    },
  },
})
