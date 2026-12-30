# A&A-AMS Phase 1 Plan: Website and Core Registration

Source: `AA_ACADEMY_MANAGEMENT_SYSTEM_AA-AMS.pdf`, Draft 1.0, 16 Dec 2026, sections 5 to 8 and 11 (Phase 1).
This file covers **Phase 1 only**. Do not plan or build Phase 2 to 4 features here.

## Goal

A visitor can browse the Academy website and catalog, enroll in a course or webinar (as a guest or with an account), and receive a confirmation. Staff can create courses and find every registration, student and course record.

## Phase 1 acceptance gate (from the PDF)

> Visitor can browse, enroll and receive confirmation; admin can retrieve registration and unique student/course records.

Phase 1 is done when all of these pass on staging:

- [ ] A visitor browses Home, About, Trainers, Catalog, Course detail, Events and Contact on desktop and mobile.
- [ ] A guest enrolls in a published course, sees an `ENR-` reference and receives a confirmation email.
- [ ] A signed-in student enrolls with their saved profile prefilled.
- [ ] A student links a past guest enrollment to their account after verification.
- [ ] An Admin or Coordinator creates a course or webinar, and the system generates a unique course code.
- [ ] An Admin finds any registration, student or course by code, ID, name or email, and exports registrations to CSV.
- [ ] Role tests pass: each role can do only what the permissions table below allows.
- [ ] UAT signed off by the Product Owner (milestone M1).

## Team and owners

| Tag      | Person    | Owns                                                                      |
| -------- | --------- | ------------------------------------------------------------------------- |
| **FE**   | Saifudine | `frontend/` (Next.js): public site, auth pages, student account, admin UI |
| **BE**   | Coworker  | `backend/` (NestJS): database, API, auth, emails, code and ID generation  |
| **BOTH** | Both      | Decisions, API contract, CI, integration, testing, deployment, UAT        |

Estimated duration: 6 to 8 weeks (PDF estimate). With two people and an admin UI built by hand, 8 weeks is the realistic target. Week 8 is the buffer; protect it.

## How to use this file

- Each task has an ID (`T0.3`), an owner, what it depends on, and a "done when" line.
- Tick the box when the task is merged to `main`, not when the code is written.
- Tasks are sized to fit one working session (half a day to one day). If a task grows, split it here first.
- Record progress and handoffs in `docs/progress.md`. Record decisions in `docs/decisions/`.
- Work in feature slices: FE builds against mocks, BE builds the endpoint, then both connect the slice (see "Integration" tasks).

---

## Decisions needed before coding

These block specific tasks. Each has a proposed default so work can start; confirm with Philen (or the Product Owner) and record the answer in `docs/decisions/`.

| ID  | Question                                                                                                    | Proposed default                                                                                                                                                   | Blocks     |
| --- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- |
| D1  | BUS and IT cover several subjects, so codes can collide (two `BUS2601-101`). How is the subject identified? | DB unique constraint on the code; generator increments BB (batch) when a code exists, and never reuses a code. Raise the subject problem with Philen.              | T3.2       |
| D2  | Codes need a batch number (BB), but batch management is Phase 2.                                            | Phase 1 includes a minimal **Offering** (one run of a course: batch no., dates, capacity, trainer, mode, venue/link, deadline, status). No batch scheduling tools. | T1.5, T3.2 |
| D3  | Is a webinar a course or an Event?                                                                          | A webinar is a course with delivery mode `online_live`. It gets a code and uses normal enrollment.                                                                 | T3.3, T5.4 |
| D4  | Can a Coordinator publish, or only create drafts?                                                           | Coordinator creates and edits drafts; Admin publishes, archives and deletes.                                                                                       | T5.4       |
| D5  | When does a student get an `STU-` ID?                                                                       | At their first enrollment, guest or account. Guest records are matched later by verified email.                                                                    | T1.6, T4.5 |
| D6  | How does a returning student prove a past guest enrollment is theirs?                                       | 6-digit email OTP sent to the email on the guest enrollment, 10-minute expiry, 5 tries.                                                                            | T4.9       |
| D7  | Launch language                                                                                             | English at launch; Khmer-ready (next-intl set up, `km` messages file present).                                                                                     | T0.6       |
| D8  | Currency                                                                                                    | USD only in Phase 1 (fee is displayed, no payment taken).                                                                                                          | T1.5       |
| D9  | Email provider                                                                                              | Resend (simple API) for staging and production; Mailpit locally.                                                                                                   | T5.9       |
| D10 | Admin UI approach                                                                                           | Built in Next.js at `/admin` with shadcn/ui, TanStack Table, React Hook Form and Zod.                                                                              | T5.1       |
| D11 | Nav items with no Phase 1 feature: Certificates (Phase 2), News & Resources (not in any WBS).               | Hide both from the nav in Phase 1.                                                                                                                                 | T1.2       |
| D12 | Events registration (section 6)                                                                             | Events are list and detail only. Events that need sign-up are created as courses or webinars (D3).                                                                 | T2.7       |

## Phase 1 roles and permissions

Phase 1 uses 4 roles. Super Admin is merged into Admin, and there is one Admin account (D57). The role system stores the other PDF roles so later phases add permissions, not a new login system.

| Action                                                        | Visitor | Student | Coordinator | Admin |
| ------------------------------------------------------------- | :-----: | :-----: | :---------: | :---: |
| Browse public site, catalog, trainers, events                 |    ✓    |    ✓    |      ✓      |   ✓   |
| Enroll as guest                                               |    ✓    |         |             |       |
| Enroll with saved profile, view own enrollments, edit profile |         |    ✓    |             |       |
| Link past guest enrollments (after OTP)                       |         |    ✓    |             |       |
| Create and edit course or webinar drafts, offerings           |         |         |      ✓      |   ✓   |
| Publish, archive course (D4)                                  |         |         |      ✗      |   ✓   |
| Delete course (soft delete; code is never reused)             |         |         |      ✗      |   ✓   |
| Manage trainers and events                                    |         |         |      ✓      |   ✓   |
| View and update registrations, export CSV                     |         |         |      ✓      |   ✓   |
| View students, export CSV                                     |         |         |      ✓      |   ✓   |
| Basic reports                                                 |         |         |      ✓      |   ✓   |
| Read and close contact inquiries                              |         |         |      ✓      |   ✓   |
| Create staff accounts, assign roles                           |         |         |      ✗      |   ✓   |

## Domain rules (from the PDF)

- **Categories:** AI, LAW, TAX, HR, IT, BUS. Audience tags (SMEs, digital startups, business owners) are filters only, never part of a code.
- **Course code:** `CATEGORY + YY + BB + "-" + LPP`, e.g. `AI2601-101` (AI, 2026, batch 01, preliminary part 1). LPP: 101 to 103 preliminary parts 1 to 3; 201 intermediate; 301 advanced; 401 expert. Auto-generated, unique, never silently reused. Every course and offering also has an internal ID that never changes.
- **IDs:** `STU-2026-00001`, `TRN-2026-00001`, enrollment reference `ENR-2026-000001`. Sequences restart each year. Generated inside a DB transaction.
- **Guest enrollment fields:** name, email, phone, organization, position, selected course.
- **Catalog filters:** category, level, short or long duration, delivery mode, fee, date, trainer, language, certificate availability, target audience, course status.

## Out of scope for Phase 1

Payments and receipts, membership purchase, discounts and promotions, batch scheduling tools, attendance, certificates and QR verification, video learning, trainer login, Finance, system settings and audit log screens, Management dashboards, native apps. If a task seems to need one of these, stop and ask.

---

## Milestones

| Week   | Milestone                    | Content                                                        |
| ------ | ---------------------------- | -------------------------------------------------------------- |
| 1      | M1.0 Setup                   | Repo, scaffolds, CI, decisions, contract v0, schema v1         |
| 2 to 3 | M1.1 Public site             | Layout, static pages, trainers, events, catalog, course detail |
| 4 to 5 | M1.2 Enrollment and accounts | Guest enrollment, auth, student profile, account linking       |
| 6 to 7 | M1.3 Admin                   | Admin shell, CRUD, registrations, reports, emails              |
| 8      | M1.4 Release                 | E2E tests, staging deploy, UAT, fixes, sign-off                |

---

## P1.0 Project setup (Week 1)

- [ ] **T0.1 Kickoff** (BOTH). Agree repo layout, branch rules, commit style, decisions D1 to D12, data model outline. Done when: `docs/decisions/` has one file per decision (or a single dated file) and both have read this plan.
- [x] **T0.2 Repo skeleton** (FE). Root `README.md`, `.gitignore`, `.editorconfig`, `.env.example`, `docker-compose.yml` (PostgreSQL 16 and Mailpit), `docs/`, `PLAN.md`, `CLAUDE.md`, `AGENT.md`, `.claude/agents/`. Push to GitHub; protect `main` (PR plus 1 review). Done when: coworker clones and runs `docker compose up -d` successfully.
- [x] **T0.3 Scaffold frontend** (FE). `create-next-app` in `frontend/`: TypeScript, App Router, `src/`, Tailwind, ESLint. Add Prettier, path alias `@/*`. Done when: `pnpm dev`, `pnpm lint`, `pnpm typecheck`, `pnpm build` pass.
- [ ] **T0.4 Scaffold backend** (BE). `nest new` in `backend/`; Prisma connected to local Postgres; `GET /api/health`; Swagger at `/api/docs`; script that writes `backend/openapi.json`. Done when: health returns 200 and `openapi.json` is generated.
- [x] **T0.5 Design system base** (FE). Install shadcn/ui. Extract tokens (colors, type scale, spacing, radius) from the design prototype into Tailwind theme and CSS variables. Fonts: Google Sans Flex (Latin) and Kantumruy Pro (Khmer) via `next/font`. Done when: a `/dev/tokens` page shows colors, type and buttons matching the prototype.
- [x] **T0.6 i18n** (FE). next-intl with `en` and `km`, locale routing (`/en`, `/km`), `messages/en.json`, `messages/km.json`. Done when: switching locale changes one sample string. (D7)
- [x] **T0.7 Dev proxy** (FE). Next.js rewrites `/api/*` to `http://localhost:3001/api/*` so auth cookies stay same-origin in development. Done when: frontend calls `/api/health` through the proxy.
- [x] **T0.8 Mocks and typed client** (FE; script added, generates once backend/openapi.json exists). MSW for mocked endpoints; `openapi-typescript` script that generates `src/lib/api/schema.d.ts` from `backend/openapi.json`; thin typed fetch client. Done when: a mocked `GET /api/courses` renders typed data.
- [x] **T0.9 CI** (BOTH; frontend workflow added, backend steps activate once `backend/package.json` exists). GitHub Actions on PR: install, lint, typecheck, unit tests, build for both apps. Done when: a PR shows green checks.
- [ ] **T0.10 API contract v0** (BOTH). `docs/api-contract.md` for slices 1 and 2: catalog, course detail, trainers, events, inquiries, enrollment. Each endpoint: method, path, auth, request, response, errors. Done when: both approve it in a PR.

## P1.1 Requirements, sitemap, UI/UX and content templates (Week 1 to 2)

- [x] **T1.1 Sitemap and route map** (FE; written, awaiting backend review). `docs/sitemap.md`: every Phase 1 page, its route, who can see it, and the API it calls. Depends: D11. Done when: reviewed by BE.
- [x] **T1.2 Site layout** (FE). `SiteHeader` (logo, nav from the design, locale switch, Login / Register button), mobile menu, `SiteFooter`. Hide Certificates and News (D11). Done when: layout matches the prototype at 375, 768 and 1280 px.
- [x] **T1.3 Base components** (FE). Button, Input, Textarea, Select, Checkbox, FormField with error, Card, CategoryBadge (AI, LAW, TAX, HR, IT, BUS), StatusBadge, Pagination, Skeleton, EmptyState, Toast, Dialog. Done when: all shown on `/dev/components`, keyboard accessible.
- [x] **T1.4 Content request list** (FE; written, awaiting reply). `docs/content-needed.md` from PDF section 15: About text, mission, contact details, course list, trainer bios and photos, policies. Send to supervisor. Done when: sent and logged in `docs/progress.md`.
- [ ] **T1.5 Database schema v1** (BE). Prisma models: User, Role, UserRole, RefreshToken, EmailToken, Student, Trainer, Category, Course, Offering (D2), Enrollment, Event, ContactInquiry, IdCounter, AuditLog. Unique constraints on all codes and IDs. Done when: migration runs and BE explains the schema to FE.
- [ ] **T1.6 ID generation** (BE). Service for `STU`, `TRN`, `ENR` IDs with yearly sequences in `IdCounter`, row-locked inside a transaction. Unit tests including 50 concurrent requests with no duplicates. Depends: T1.5, D5.
- [ ] **T1.7 Seed data** (BE). 6 categories; fake trainers (Dr. KEO Dara, Mr. CHAN Rithy, Ms. LIM Sopheap, Mr. SOK Vannak, Ms. PHAN Sreyleak, Mr. NHEM Samnang); one course per category matching the prototype; one webinar; 2 events; 1 Admin and 1 Coordinator test account. All people, emails (`@example.com`), phones (`012-000-xxx`) and venues are fake. Done when: `pnpm db:seed` is repeatable.

## P1.2 Home, About, Contact, Events and trainer directory (Weeks 2 to 3)

- [ ] **T2.1 Trainers API** (BE). `GET /api/trainers`, `GET /api/trainers/:id`; public fields only (no email or phone). Done when: matches contract, tests pass.
- [ ] **T2.2 Events API** (BE). `GET /api/events` (upcoming first), `GET /api/events/:slug`.
- [ ] **T2.3 Inquiries API** (BE). `POST /api/inquiries` with validation and rate limit; stores inquiry; emails the Academy inbox.
- [x] **T2.4 Home page** (FE). Hero, featured courses, upcoming events, trainer highlights, membership CTA (links to the info page). Uses mocks until T3.4 and T2.1 merge.
- [x] **T2.4b Home: upcoming events and trainer highlights** (FE; frontend done on mocks, public endpoints drafted). Not in the prototype; T2.4 followed the prototype (decision by Saifudine, 2026-12-16). Added an "Upcoming events" strip (next 3 from `GET /api/events`), a "Trainer highlights" row (from `GET /api/trainers`), and a featured course from `GET /api/courses?featured=true` in the hero. Depends: T2.1, T2.2, T2.10. Done when: all render live data with loading, empty and error states.
- [x] **T2.5 About Us page** (FE). Background, mission, vision, partners, achievements. Text from messages files, placeholder until T1.4 content arrives.
- [x] **T2.6 Trainers directory and profile** (FE). Grid with photo, name, specialization; profile page with bio, credentials, assigned courses.
- [x] **T2.7 Events list and detail** (FE). Depends: D12.
- [x] **T2.8 Contact page** (FE). Address, email, phone, map embed, inquiry form with client and server validation and success state.
- [x] **T2.9 Membership info page** (FE). Benefits and terms only, price shown as "coming soon". No purchase (Phase 2).
- [x] **T2.9b Member home prototype** (FE, design only). Requested by Saifudine 2026-12-17. How Home differs for a logged-in member versus a guest: greeting and membership status in the hero, member prices on course cards, "My enrollments" strip, no "Become a member" prompts. Prototype screen in the design artifact plus a dev-only page at `/dev/member-home` with fake data; not linked from the site, no auth or membership logic (Phase 2). Done when: both exist and match.
- [ ] **T2.10 Integration: slice 1** (BOTH). Swap mocks for real API on Home, Trainers, Events, Contact. Done when: works against local backend with seed data.

## P1.3 Categories, search, filters, course detail and code generation (Weeks 2 to 3)

- [ ] **T3.1 Categories API** (BE). `GET /api/categories`.
- [ ] **T3.2 Course code generator** (BE). Builds `CATEGORY+YY+BB-LPP`; DB unique constraint is the final check; retries on collision; codes of deleted courses stay reserved. Tests: format, each level, collision, year rollover. Depends: D1, D2.
- [ ] **T3.3 Courses API** (BE). `GET /api/courses` with all catalog filters, text search, sort, pagination; `GET /api/courses/:code` with offerings and trainer. Only published courses are public. Depends: D3.
- [x] **T3.4 Catalog page** (FE). Filters in a sidebar (drawer on mobile), filter state in the URL, result cards with code, category badge, mode, date, fee; empty state; pagination.
- [x] **T3.5 Course detail page** (FE). Overview, objectives, level, duration, mode, fee, upcoming offerings with seats left and deadline, trainer card, Enroll button. Webinar variant shows date, time and "online live" (D3).
- [x] **T3.5b Course detail extras** (FE). Add-to-calendar links (Google, Outlook, .ics) on webinars, course FAQ, course poster stand-in, Khmer strings. Discount rows wait for the discounts phase.
- [ ] **T3.5c Course outline downloads** (FE). Course outline and administrative details PDFs on course pages, once the Academy provides the files and the API returns their URLs.
- [x] **T3.6 Search** (FE). Search box in header and catalog, submits to catalog with `?q=`.
- [x] **T3.6b Site search** (FE; done on mocks, checked in a browser 2026-12-24; real data comes with T3.8). Header search goes to `/search?q=`: courses, events, trainers and pages, every keyword matched at a word start (Khmer anywhere). Catalog `?q=` uses the same matcher. Needs T3.8 and the events and trainers APIs to search real data.
- [x] **T3.7 SEO basics** (FE). Page metadata, Open Graph, `sitemap.xml`, `robots.txt`, course pages rendered on the server.
- [ ] **T3.8 Integration: catalog** (BOTH). Real API for catalog, detail and search; check every filter against seed data.

## P1.4 Guest enrollment, accounts, reusable profile and student IDs (Weeks 4 to 5)

- [ ] **T4.1 Contract v1** (BOTH; frontend draft added, backend approval pending). Add auth, account and enrollment endpoints to `docs/api-contract.md`.
- [ ] **T4.2 Auth API** (BE). Register, verify email, login, refresh (rotating, hashed in DB), logout, forgot and reset password, `GET /api/auth/me`. Access JWT 15 minutes; both tokens in `httpOnly`, `Secure`, `SameSite=Lax` cookies. Rate limit login and reset. Role guard on every protected route.
- [x] **T4.3 Auth pages** (FE). Login, register, verify email, forgot password, reset password. Clear error messages; no account enumeration in messages.
- [ ] **T4.3b Sign in with Google** (BOTH). FE done on T4.3: "Continue with Google" on login and register links to `GET /api/auth/google?locale&next`; failures land on `/login?error=google`. BE: Google OAuth, create or match the account by verified Google email (then D5 matching applies), set the same session cookies, redirect to `next`.
- [x] **T4.4 Session handling** (FE). `useSession` from `/api/auth/me`; middleware protects `/account` and `/admin`; silent refresh on 401 once, then redirect to login. Tokens never touch JavaScript.
- [ ] **T4.5 Enrollment API** (BE). `POST /api/enrollments` for guests and students: checks published, deadline, capacity, duplicate; creates or matches Student (D5); returns `ENR-` reference; sends confirmation email. Payment status stored as `not_required` in Phase 1.
- [x] **T4.6 Enrollment form and confirmation** (FE). Form with name, email, phone, organization, position, selected offering; prefilled and editable for signed-in students; confirmation page with reference, course, dates, next steps.
- [ ] **T4.7 Student profile API** (BE). `GET/PATCH /api/me/profile`, `GET /api/me/enrollments`.
- [x] **T4.8 Student account pages** (FE). Profile edit, My enrollments list with status.
- [ ] **T4.9 Link guest enrollments** (BOTH; FE done). BE: `POST /api/me/link-enrollments/request` sends OTP; `.../confirm` links matching guest enrollments. FE: flow with OTP input. Depends: D6.
- [ ] **T4.10 Integration: enrollment and accounts** (BOTH). Full flows against real API: guest enroll, register, verify, login, enroll with prefill, link.

## P1.5 Admin, notification emails, basic reports and UAT (Weeks 6 to 8)

- [x] **T5.1 Admin shell** (FE). `/admin` layout, sidebar (Dashboard, Registrations, Courses, Students, Trainers, Events, Inquiries, Reports, Users), items shown by role, data table component (TanStack Table: sort, filter, paginate, CSV export button). Depends: D10.
- [ ] **T5.2 Admin users API and page** (BOTH; frontend done, backend pending). Admin creates and deletes Coordinator accounts. There is one Admin (D57): BE adds a database constraint and a server command that creates the account and hands it over. Coordinator cannot open this page or call the API.
- [ ] **T5.3 Admin courses API** (BE). CRUD for courses and offerings; `POST /:id/publish` and `/archive` (Admin only, D4); code preview before save; soft delete. Every change written to AuditLog.
- [x] **T5.4 Admin course and webinar forms** (FE; done on mocks, checked in a browser 2026-12-24; the real API is T5.3). Create and edit with live code preview, delivery mode (including `online_live`), offering fields, draft and publish states by role. Depends: D3, D4.
- [ ] **T5.5 Admin trainers** (BOTH; frontend done on mocks, backend pending). CRUD with photo upload (presigned upload to R2 or S3; local folder in dev). `TRN-` ID generated on create.
- [ ] **T5.6 Admin registrations** (BOTH; frontend done on mocks, backend pending). List with filters (course, offering, status, date), search by `ENR-`, name or email; detail; change status (confirmed, cancelled); CSV export.
- [ ] **T5.7 Admin students** (BOTH; frontend done on mocks, backend pending). List and search by `STU-`, name, email; detail with enrollment history; CSV export.
- [ ] **T5.8a Admin events** (BOTH; frontend done on mocks, backend pending). Events CRUD (create, edit, delete). Split from T5.8 on 2026-12-18 (too big for one session).
- [ ] **T5.8b Admin inquiries** (BOTH; frontend done, backend pending). Inquiries inbox with open and closed status. Split from T5.8.
- [ ] **T5.9 Notification emails** (BE). Templates: enrollment confirmation (student), new enrollment alert (Academy), verify email, reset password, link OTP, inquiry alert. Sent through the provider in D9; Mailpit locally.
- [ ] **T5.10 Basic reports** (BOTH; frontend done, backend pending). Registrations by course, category and period; new students per period; fill rate per offering (confirmed / capacity). Table plus simple chart; CSV export.
- [x] **T5.11 Admin dashboard** (FE; frontend done on mocks, dashboard endpoint drafted). Counts for today and this month, latest registrations, offerings closing soon.
- [x] **T5.12 E2E tests** (frontend on mocks; backend pending). Playwright: visitor browse to enroll to confirmation; student register, verify, enroll with prefill; link guest enrollment; Coordinator creates draft, Admin publishes; Coordinator blocked from Users and Publish; Admin finds a registration and exports CSV.
- [x] **T5.13 Quality pass** (FE). Mobile and cross-browser check (Chrome, Safari, Firefox), accessibility check (keyboard, labels, contrast), Lighthouse on Home, Catalog and Course detail.
- [ ] **T5.14 Staging deploy** (BOTH). VPS with Docker Compose and Caddy (HTTPS); GitHub Actions builds images; nightly database backup copied off the server; one test restore. Secrets only in server env.
- [ ] **T5.15 UAT** (BOTH). Product Owner runs the acceptance gate checklist on staging; log issues; fix; retest.
- [ ] **T5.16 Phase 1 sign-off** (BOTH). Acceptance gate ticked, known issues listed, `docs/runbook.md` (deploy, restart, restore) written. Milestone M1.

---

## Risks for Phase 1

| Risk                                             | Impact | Mitigation                                                             |
| ------------------------------------------------ | ------ | ---------------------------------------------------------------------- |
| Admin UI built by hand takes longer than planned | High   | Reuse one data table and one form pattern for every admin page (T5.1)  |
| Decisions D1 to D4 unanswered                    | High   | Build with the defaults; record them; change in one place if overruled |
| Course and trainer content not delivered         | High   | Send T1.4 in week 1; build with fake seed data meanwhile               |
| Frontend and backend drift apart                 | Medium | Contract first; generated types; connect each slice before the next    |
| Auth cookie issues between apps                  | Medium | Same-origin proxy in dev (T0.7); same parent domain in staging         |
