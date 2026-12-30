# frontend

Next.js app (App Router, TypeScript). Owner: frontend developer (see `PLAN.md`, tag FE).

The folders below are placeholders (`.gitkeep`) that follow "Frontend structure" in `CLAUDE.md`. The app itself is scaffolded in T0.3.

| Folder                        | Holds                                                               | Filled in        |
| ----------------------------- | ------------------------------------------------------------------- | ---------------- |
| `src/app/[locale]/(public)/`  | Home, about, trainers, courses, events, membership, contact, enroll | T2.x, T3.x, T4.6 |
| `src/app/[locale]/(auth)/`    | Login, register, verify email, forgot and reset password            | T4.3             |
| `src/app/[locale]/(account)/` | Account, enrollments, link enrollment                               | T4.8, T4.9       |
| `src/app/admin/`              | Admin portal (English only in Phase 1)                              | T5.x             |
| `src/components/ui/`          | shadcn/ui primitives                                                | T0.5, T1.3       |
| `src/components/site/`        | SiteHeader, SiteFooter, shared public components                    | T1.2             |
| `src/components/admin/`       | AdminShell, DataTable, admin form parts                             | T5.1             |
| `src/features/<feature>/`     | Components, hooks, schemas, API calls for one feature               | per task         |
| `src/lib/api/`                | Generated `schema.d.ts`, `client.ts`                                | T0.8             |
| `src/lib/auth/`               | Session hook, middleware helpers                                    | T4.4             |
| `src/i18n/`, `src/messages/`  | i18n config, `en.json`, `km.json`                                   | T0.6             |
| `src/mocks/`                  | MSW handlers and fixtures                                           | T0.8             |
| `src/tests/e2e/`              | Playwright tests                                                    | T5.12            |

Note for T0.3: the scaffolding tool may refuse a non-empty folder. Scaffold into a temporary folder and move the files in, keeping this tree.

## Scripts

Scaffolded in T0.3 with `create-next-app` (Next.js 16, React 19, Tailwind CSS 4, ESLint, Turbopack). Package manager: pnpm.

| Command                             | Does                                               |
| ----------------------------------- | -------------------------------------------------- |
| `pnpm dev`                          | Dev server on http://localhost:3000                |
| `pnpm build`                        | Production build                                   |
| `pnpm lint`                         | ESLint (Next.js rules, Prettier-compatible)        |
| `pnpm typecheck`                    | Generates Next.js route types, then `tsc --noEmit` |
| `pnpm format` / `pnpm format:check` | Prettier                                           |

`pnpm test` (Vitest) is added with the first unit tests.
