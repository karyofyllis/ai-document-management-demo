---
name: ui-design-system
description: >-
  UI conventions for DocVault: stock shadcn components only (base-vega, Base UI primitives),
  Tailwind 4, Phosphor icons, presenters, RHF + Zod forms. Use when adding pages, components,
  dialogs or forms.
---

# UI — DocVault

## shadcn only, restyled in place
- Use **only components from the shadcn registry**. Add them with the CLI:
  `bunx shadcn@latest add <component>` (e.g. `table`, `dialog`, `badge`, `sidebar`, `command`,
  `popover`, `sonner`, `skeleton`, `dropdown-menu`, `toggle-group`).
- The look is set **once** in `src/shared/components/ui/` (we own that code): pill buttons and inputs,
  `rounded-xl` cards and menus with soft shadows, small uppercase table headers. Keep each
  component's API; don't build primitives from outside the registry. If something is missing,
  compose shadcn components in a feature component.
- Brand is emerald (tokens in `src/app/globals.css`): solid emerald sidebar, amber folders,
  file-kind colors via `text-file-*` utilities and `FileIcon`.

## Data
- Data tables: **TanStack Table v9** (`useTable`, `tableFeatures`) through
  `src/shared/components/data-table/`. The documents list and grid share one table (same sorting).
- Client requests: **TanStack Query** hooks in `src/ui/*/hooks/`, API wrappers in `apis/`.

## Where code goes
- `src/ui/` is the UI layer only, one folder per feature (`ask`, `auth`, `documents`, `workspaces`)
  with `apis/`, `hooks/`, `components/`, `lib/` (presenters), `data/` (view models), `schemas/`.
- Feature UI in `src/ui/{feature}/components/`. Components render view models (`T*`), not entities.
- Code used by more than one feature goes in `src/shared/`: `components/` (shadcn `ui/`,
  `data-table/`, app-wide pieces), `hooks/` (generic React hooks), `lib/` (`cn`, `api-client`, helpers).
- Formatting (dates, sizes, statuses) in presenters, not JSX.
- Forms: shadcn `field` (base-vega has no `form`) + react-hook-form `Controller` + Zod, schemas in `src/ui/*/schemas/`.
- Icons: Phosphor (`@phosphor-icons/react`). Toasts: shadcn `sonner`.

## Layout
- Shell: emerald sidebar (All files, Ask, Members, Usage for admins, recent chats) + top bar (global search,
  account menu). Documents: header with sort, list/grid toggle and "New"; list or card grid with
  thumbnails; details panel on the right (`Sheet` below `lg`); upload tray bottom-right.
  Files open in the viewer page (`/w/:ws/files/:id`).
- Always handle loading (`skeleton`), empty and error states. Disable buttons while pending.
