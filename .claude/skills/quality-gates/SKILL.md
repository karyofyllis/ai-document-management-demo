---
name: quality-gates
description: >-
  Close-out checks for DocVault: typecheck, lint (layer rules), knip, tests, migrations review,
  manual verification. Use when finishing a change or a phase.
---

# Quality gates — DocVault

Package manager: **Bun**.

```bash
bun run typecheck
bun run lint
bun run knip    # always together with lint
bun run test    # Vitest: domain use cases with fake ports (not `bun test`)
```

- Prettier: no semicolons, double quotes, printWidth 80 (see `.prettierrc`). Run `bun run format`.
- Layer lint must pass; fix imports instead of disabling the rule.
- Knip runs every time lint runs and must pass (config in `knip.json`). Delete dead code or drop the `export` instead of adding ignores; ignore only generated/vendored code (shadcn `ui/`) or deps used outside imports (e.g. pino transports).
- Migrations: review generated SQL (renames, locks, `CREATE INDEX CONCURRENTLY` for big tables).
- Before claiming done:
  - [ ] Tenant filter on every new query; ACL enforced in the use case
  - [ ] No secrets in code; config via `src/core/env.ts`
  - [ ] Worker steps idempotent
  - [ ] Manually exercised the flow in the browser (happy path + one error path)
