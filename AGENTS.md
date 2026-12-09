<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Project conventions

## Submit + redirect: keep the button disabled until navigation finishes

When an action submits and then navigates, keep the trigger disabled until the new
page has loaded. Use `useTransition` for the push, disable while
`isSubmitting || isRedirecting`, and set the pending state before the first `await`.

## Small, reviewable steps

- One phase from `docs/PLAN.md` at a time. Write a short plan first, then implement.
- Small commits with clear messages. Keep diffs reviewable.
- If something in the docs is unclear or wrong, say so instead of guessing.

## Errors

- Domain errors are typed (`AppError` with `code` + `status`). API routes map them to HTTP.
- Rate limit → 429 with `Retry-After`. Forbidden → 403. Not found (or not allowed to know) → 404.
