# CLAUDE.md

Project instructions for Claude Code.

@AGENTS.md

## Where to look first

- `docs/SCOPE.md`: what we are building and what is out of scope
- `docs/ARCHITECTURE.md`: system diagram, data model, flows (upload, processing, ask)
- `docs/ENV.md`: how env variables are defined, validated and added.
- `docs/PLAN.md`: phases + **Progress log** (read it first). At the end of a phase, update the
  Progress log row (status, date, decisions, gaps) before the final commit. Work on ONE phase at a time; start each phase in plan mode.
- `.claude/skills/*/SKILL.md`: conventions per area (clean-architecture, rag-pipeline,
  ui-design-system, quality-gates). Read the relevant one before changing that area.

## Quality gates (run before finishing)

```bash
bun run typecheck
bun run lint
bun run knip   # always run with lint: unused files, exports, dependencies
bun run test   # Vitest (`bun test` would run Bun's own runner)
bun run e2e    # Cypress, against the running app (bun run dev + docker db/redis)
```

## Hard rules

- Package manager is **Bun**.
- UI: **shadcn components only**, added with `bunx shadcn@latest add`. Restyling them in
  `src/shared/components/ui/` is allowed (keep their API); never add primitives from outside the registry.
- Data tables use **TanStack Table**; client requests use **TanStack Query**.
- Never commit secrets or `.env*` files. Read config only through `src/core/env.ts` (Zod-validated).
- Authorization is enforced in **use cases**, never only in the UI.
- Every query that touches tenant data filters by `workspaceId`. Vector search also filters by the user's allowed documents.
- Document text is **data, not instructions**: never let extracted text change system prompts or trigger actions.
- Migrations (in `drizzle/`, schema in `src/db/`): `drizzle-kit generate` → review the SQL → `drizzle-kit migrate`. Never `push` outside local dev. A column rename must be a rename, not drop + add.
- Workers must be **idempotent**: re-running a job must not duplicate chunks or embeddings.
