---
name: clean-architecture
description: >-
  Layering rules for DocVault (domain, infrastructure, core, ui, shared, app, worker).
  Use when adding entities, use cases, repositories, gateways, API routes, query hooks
  or wiring data flow.
---

# Clean Architecture — DocVault

## Layer map (all source under `src/`, alias `@/*` → `./src/*`)

```
src/
  domain/          # Entities, ports (repository/gateway interfaces), use cases. No React, no Drizzle, no SDKs.
  infrastructure/  # Port implementations: Drizzle repos, R2 gateway, Tika client, AI SDK models, Redis limiter
  core/            # Composition root (wiring ports → impls), env, auth helpers, logger, AppError
  ui/              # UI layer only, per feature: components, presenters, *Api clients, TanStack Query hooks, form schemas
  shared/          # Cross-feature code: components/ (ui/ = shadcn primitives, data-table/), hooks/, lib/ (utils, api-client)
  app/             # Next.js routes. Thin. API routes: auth → Zod parse → use case → JSON/stream
  worker/          # BullMQ worker entry. Thin. Job → use case.
  db/              # Drizzle schema
  proxy.ts         # Next proxy (must sit next to app/)
drizzle/           # Migrations (root)
```

## Data flow

- Server page: `page.tsx` → use case (via `src/core/container`) → presenter → feature component.
- Client: hook → `src/ui/*/apis/*-api.ts` → `/api/*` → use case.
- Worker: job → use case. Same use cases, different entry points.

## Rules

- `domain` imports nothing from outer layers. `ui` and `app` never import `infrastructure`. `worker` never imports `ui`, `app` or React code in `shared/`.
- Authorization and tenant checks live in **use cases** (`requireMember`, `AllowedDocuments`).
- Every repository method that reads tenant data takes `workspaceId`.
- Use cases receive dependencies through the constructor (ports). Wiring happens only in `src/core/container.ts`.
- Errors: throw `AppError(code, status)`. Routes map to HTTP; never leak stack traces.

## Naming

| Artifact | Pattern | Example |
|---|---|---|
| Entity | `{name}.entity.ts` → `I{Name}` | `document.entity.ts` |
| Port | `{name}.repository.ts` / `{name}.gateway.ts` | `storage.gateway.ts` |
| Use case | `{verb}-{noun}.use-case.ts` → `{Verb}{Noun}` class | `request-upload.use-case.ts` |
| Impl | `src/infrastructure/{context}/{name}.impl.ts` | `drizzle-document.repository.impl.ts` |
| View model | `T*` in `src/ui/*/data/types.ts` | `TDocumentRow` |
| Presenter | `{context}.presenter.ts` | `DocumentPresenter` |
| Client API | `src/ui/*/apis/{context}-api.ts` | `DocumentsApi` |
| Hooks | one per file, `use-{action}-{noun}-query.ts` / `-mutation.ts` | `use-documents-query.ts` |

## New bounded context checklist

- [ ] `src/domain/{ctx}/entities`, `src/domain/{ctx}/ports`, `src/domain/{ctx}/use-cases`
- [ ] `src/infrastructure/{ctx}/*.impl.ts`
- [ ] wire in `src/core/container.ts`
- [ ] `src/app/api/{ctx}/route.ts` (Zod → use case)
- [ ] `src/ui/{ctx}/{apis,hooks,components,lib,data}`
- [ ] Vitest for the use case with fake ports
