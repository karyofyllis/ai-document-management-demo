---
name: ui-design-system
description: >-
  UI conventions for DocVault: stock shadcn components only (base-vega, Base UI primitives),
  Tailwind 4, Phosphor icons, presenters, RHF + Zod forms. Use when adding pages, components,
  dialogs or forms.
---

# UI — DocVault

## Stock shadcn only
- Use **only components from the shadcn registry**. Add them with the CLI:
  `bunx shadcn@latest add <component>` (e.g. `table`, `dialog`, `form`, `badge`, `sidebar`,
  `sonner`, `skeleton`, `dropdown-menu`, `progress`, `tabs`, `textarea`, `input`, `select`).
- **Do not edit files in `src/components/ui/`** and do not build custom primitives. If something is
  missing, compose existing shadcn components in a feature component, or check the registry
  (blocks like `sidebar-07`, `login-04`) before writing anything new.
- Styling via component props/variants and Tailwind utility classes on wrappers only.

## Where code goes
- Feature UI in `src/features/{feature}/components/`. Components render view models (`T*`), not entities.
- Formatting (dates, sizes, statuses) in presenters, not JSX.
- Forms: shadcn `field` (base-vega has no `form`) + react-hook-form `Controller` + Zod, schemas in `src/features/*/schemas/`.
- Icons: Phosphor (`@phosphor-icons/react`). Toasts: shadcn `sonner`.

## Layout
- shadcn sidebar block: Documents, Ask, Audit, Settings. Documents = `table` + status `badge`.
  Ask = chat panel (`scroll-area`, `textarea`, `button`).
- Always handle loading (`skeleton`), empty and error states. Disable buttons while pending.
