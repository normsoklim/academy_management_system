# CLAUDE.md: A&A-AMS

A&A Academy Management System (A&A-AMS): the public website and registration platform for Ann & Associates Academy.
**Current scope: Phase 2 (Operations and Payments), frontend on mocks.** The Phase 3 (LMS) frontend is also being built on mocks (D58). Phase 1 (`PLAN.md`) still has open backend, staging and sign-off tasks, and Phase 2 stays behind feature flags until it is signed off (D56). See `AGENT.md` for how to work.

@AGENT.md

## Start of every session

1. Read `docs/progress.md` (latest entry first) to see where the last session stopped.
2. For Phase 1 work, open `PLAN.md` (IDs like `T5.14`) and find the task you are working on. Read only the sections you need.
3. Check `docs/decisions/` for any decision that affects the task.
4. If the user did not ask for the task and it is not in `PLAN.md`, ask before building it.

## Team

- **Frontend (`frontend/`)**: Saifudine. This is the default owner for Claude Code sessions on this machine.
- **Backend (`backend/`)**: coworker. Do not edit `backend/` unless the user explicitly asks. If the frontend needs a backend change, write it as a request in `docs/progress.md` under "Requests for backend".

## Stack

| Layer | Choice |
|---|---|
| Frontend | Next.js (App Router, TypeScript strict), Tailwind CSS, shadcn/ui |
| Forms | React Hook Form + Zod |
| Client data | TanStack Query for client-side fetching and mutations; server components fetch public data directly |
| Tables (admin) | TanStack Table |
| i18n | next-intl, locales `en` (launch) and `km` (ready) |
| API types | `openapi-typescript` generated from `backend/openapi.json` into `frontend/src/lib/api/schema.d.ts` |
| Mocks | MSW, used until an endpoint is marked "ready" in `docs/api-contract.md` |
| Backend | NestJS, Prisma, PostgreSQL 16, Swagger at `/api/docs` |
| Auth | 15-minute access JWT + rotating refresh token (hashed in DB), both in `httpOnly`, `Secure`, `SameSite=Lax` cookies |
| Email | Resend (staging, production), Mailpit (local) |
| Tests | Vitest + Testing Library (FE unit), Jest (BE), Playwright (E2E) |
| Hosting | One VPS, Docker Compose, Caddy, Singapore region |
| Package manager | pnpm |

## Commands

```bash
docker compose up -d                 # Postgres + Mailpit
cd frontend && pnpm dev              # http://localhost:3000
cd frontend && pnpm lint && pnpm typecheck && pnpm test
cd frontend && pnpm api:types        # regenerate types from backend/openapi.json (needs the backend, T0.4)
cd frontend && pnpm test:e2e         # Playwright
```

## Where things go

- `docs/api-contract.md`: source of truth for every endpoint. `docs/sitemap.md`: pages, routes, access, APIs.
- `frontend/src/features/<feature>/`: components, hooks, schema and API calls for one feature.
- `frontend/src/components/ui/`: shadcn/ui primitives (edit sparingly). `components/site/` and `components/admin/`: shared parts.
- `frontend/src/app/admin/`: admin portal, English only. Public, auth and account pages live under `app/[locale]/`.
- `frontend/src/lib/features.ts`: feature flags. `frontend/src/lib/auth/permissions.ts`: who may do what, for menus, route guards and mocks.
- Unit tests sit next to the code; Playwright tests are in `frontend/e2e/`.

## Frontend rules

- Next.js 16 differs from older versions. Follow `frontend/AGENTS.md` and check the bundled docs before using an API you are not sure of.
- All user-facing text goes through next-intl messages.
- Every fetch goes through `lib/api/client.ts` with generated types. Never hand-write response types that the contract already defines.
- Filters, search and pagination live in the URL query string so pages can be shared and reloaded.
- Forms: Zod schema in `features/<feature>/schema.ts`, shared by the form and any server action. Show field errors and a form-level error.
- Accessibility: WCAG AA, fully usable by keyboard.
- Responsive, mobile first: check 375, 768 and 1280 px.
- Every page has loading, empty and error states.
- Auth tokens never go in localStorage, sessionStorage or JavaScript-readable cookies.
- A new dependency needs the user's approval and a one-line reason in the PR description.

## Design source

- **Clickable prototype:** claude.ai artifact "A&A Training section replica" (link in the team's project notes). It is the visual reference for layout, colors, type and components.
- **Online LMS canvas:** claude.ai artifact "A&A Academy online LMS" (14 screens). It is the visual reference for Phase 3 screens only (D58), including its own header and colors (`--lms-*` in `globals.css`).
- **Course pages:** `/courses/[code]` and `/learn/courses/[code]` follow the Coursera course page in our own colors (D61), not the prototype or the canvas.
- **Figma:** file "AA-academy" (older wireframe). The prototype wins when they disagree. The account is on the Starter plan and has hit the MCP request limit, so use Figma only when the task needs it.
- **Fonts:** Google Sans Flex for Latin, Kantumruy Pro for Khmer, via `next/font`.
- **Brand:** only the brand name is real (Ann & Associates Academy / Law Firm / Co., Ltd). Take colors and spacing from the prototype; do not invent a new palette.
- **Category labels:** short codes only (AI, LAW, TAX, HR, IT, BUS).

## Data rules

- Seed and test data are fake: people, emails (`@example.com`), phones (`012-000-xxx`), addresses, venues, dates and prices. Never use real names or contacts from the live website.
- Fake trainers: Dr. KEO Dara (TRN-2026-00001, AI), Mr. CHAN Rithy (TRN-2026-00002, LAW), Ms. LIM Sopheap (TRN-2026-00003, HR), Mr. SOK Vannak (TRN-2026-00004, IT), Ms. PHAN Sreyleak (TRN-2026-00005, TAX), Mr. NHEM Samnang (TRN-2026-00006, BUS).
- Course code, ID formats, categories, roles and permissions: see "Domain rules" and the permissions table in `PLAN.md`; for Phase 2 and 3, `frontend/src/lib/auth/permissions.ts`. Names on screen (D57): `coordinator` is Trainer Management, `finance` is Accountant, `admin` is Administrator (one account only). Do not change them without a decision file.

## Phase 2 boundaries

In scope: batches and sessions, trainer portal, membership, payments, invoices, refunds, promotions, group registration, attendance, certificates and QR verification, Finance, settings and audit log screens.

Phase 3: the 14 screens of the online LMS canvas (D58) and the five parts in D59 (unpublishing, new courses, progress of one student, reports, discount codes) and the three in D60 (learning pass price, live catalog, free lesson), on mocks, behind `NEXT_PUBLIC_FEATURE_LMS`.

Phase 4: only the KPI dashboard (D63), on mocks, behind `NEXT_PUBLIC_FEATURE_KPI`.

Do not build: other Phase 3 work; other Phase 4 work (corporate portal, marketing automation, recommendations); native apps.

- **Feature flags:** every Phase 2 screen and menu item sits behind a flag in `frontend/src/lib/features.ts` (`NEXT_PUBLIC_FEATURE_*=enabled`, off by default, read at build time). With every flag off, the site behaves as in Phase 1. A flag hides screens; the API still enforces access.
- **The server decides** prices, discounts, seats, eligibility and payment status. The frontend sends choices and shows what the API returns. It never calculates a total to charge or marks a payment as paid.
- **Money** is integer US cents in new Phase 2 fields, named `...Cents`. Phase 1 `fee` fields stay in dollars until the backend agrees a change.
- **Payment:** Bakong KHQR, confirmed automatically after the backend verifies it with Bakong (D54). A screenshot never confirms a payment.
- Open business answers use the proposed defaults (`docs/decisions/2026-12-22-phase-2-open-decisions.md`).

## Skills

- `dataviz`: before writing any chart code.
- `claude-security:claude-security`: scan the auth and enrollment code before staging (T5.14), and payments and certificates before release (P2.3-15, P2.6-03).
- `engineering:deploy-checklist`: before staging and production deploys.
- `humanizer`: when rewriting page copy.

## Git workflow

- `main` is protected. Work on `feat/<task-id>-<short-name>`, e.g. `feat/T3.4-catalog-page`.
- Commits: Conventional Commits with the task ID, e.g. `feat(catalog): add filter drawer [T3.4]`. Work-in-progress commits start with `wip:`.
- One PR per task. The other person reviews. Do not push to `main` or force-push shared branches.
- Never commit `.env`, secrets, real personal data or generated build output.

## Definition of done (per task)

- Matches the request (Phase 1: the task's "done when" line in `PLAN.md`) and follows the frontend rules above
- `pnpm lint`, `pnpm typecheck` and `pnpm test` pass
- UI changes checked in a browser at 375 and 1280 px, with keyboard
- API calls match `docs/api-contract.md`
- Phase 1 task ticked in `PLAN.md`, entry added to `docs/progress.md`
