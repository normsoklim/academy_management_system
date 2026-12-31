# Sitemap and route map

Every Phase 1 page, its route, who can see it and the API it calls. Written in T1.1 and reviewed by the backend owner.

Locales: `en` (launch) and `km` (ready) for all public, auth and account pages (D7). Admin and dev pages are English-only. Cookie-protected routes are guarded by `src/proxy.ts` (presence check) and `apiFetch`/the API (401 refresh once, then login redirect; 403 for the wrong role).

## Public pages (`/[locale]/...`)

| Page | Route | Access | API |
| --- | --- | --- | --- |
| Home | `/` | Public | `GET /api/courses?featured=true`, `GET /api/events` (next 3 upcoming), `GET /api/trainers` (highlights); an active member also `GET /api/me/membership`, `/me/enrollments`, `/me/profile`, `/membership/plan`, `/courses` — T2.4b, fixtures until T2.10/T3.8 |
| About | `/about` | Public | None (content from messages) |
| What we do | `/about/what-we-do` | Public | None (content from messages) |
| Trainers directory | `/trainers` | Public | `GET /api/trainers` (fixtures until T2.10) |
| Trainer profile | `/trainers/[id]` | Public | `GET /api/trainers/:id` (fixtures until T2.10) |
| Course catalog | `/courses` (`?q, category, format, level, duration, from, to, minFee, maxFee, trainer, lang, audience, avail, sort, view, page`) | Public | `GET /api/courses` with filters, search, sort and pagination (T3.3/T3.8; fixtures until then; prices from the API with the `MEMBERSHIP` flag) |
| Course / webinar detail | `/courses/[code]` | Public | `GET /api/courses/:code` (T3.3/T3.8; fixtures until then; prices from the API with the `MEMBERSHIP` flag) |
| Events | `/events` | Public | `GET /api/events` (upcoming then past; fixtures until T2.10) |
| Event detail | `/events/[slug]` | Public | `GET /api/events/:slug` (fixtures until T2.10) |
| Membership info | `/membership` | Public | None with the `MEMBERSHIP` flag off (benefits and terms only). With it on: `GET /api/membership/plan`, and for students `GET/POST /api/me/membership` |
| Checkout | `/checkout/[payToken]` (`PAYMENTS` flag, else 404; not indexed) | Anyone with the pay link | `GET /api/pay/:payToken`, `POST /api/payments`, `POST /api/payments/transfer`, `POST /api/uploads/payment-proof` |
| Contact | `/contact` | Public | `POST /api/inquiries` (form validation client + server; rate limit) |
| Privacy Policy | `/privacy` | Public | None (placeholder text from messages, `noindex` until the approved text is in) |
| Terms and Conditions | `/terms` | Public | None (as above) |
| Refund Policy | `/refunds` | Public | None (as above) |
| Site search | `/search?q=` | Public | Only public content: courses, events, trainers and static pages (`noindex`). Uses `GET /api/courses`, `/api/events`, `/api/trainers` when wired; local fixtures until T3.8 |
| Enroll | `/enroll?course=<code>` | Public (guest) or student session | `GET /api/courses/:code` (offering details; fixtures until T3.8; prices from the API with the `MEMBERSHIP` flag), `POST /api/enrollments`, `POST /api/pricing/quote` (`PROMOTIONS` flag); signed-in students prefill from the session/profile |
| Group registration | `/enroll/group?course=<code>` (`PROMOTIONS` and `PAYMENTS` flags, else 404) | Public (guest) or student session | `POST /api/pricing/quote`, `POST /api/group-registrations`; groups of 2 to 19 pay straight away, 20 or more ask for a quote |
| Check a certificate | `/verify` (`?number=`), `/verify/[token]` (the QR code opens it; `CERTIFICATES` flag, else 404) | Public | `GET /api/verify/:token`, `GET /api/verify/number/:number` |
| Localized not found | `/[locale]/...` unknown paths | Public | None (`noindex`) |
| Sitemap / robots | `/sitemap.xml`, `/robots.txt` | Public | None; public pages only, private/admin/dev paths kept out of the index |

## Auth pages (`/[locale]/(auth)/...`)

| Page | Route | Access | API |
| --- | --- | --- | --- |
| Login | `/login` (`?next=`, `?error=google`) | Visitor | `POST /api/auth/login`, `GET /api/auth/google?locale&next` (T4.2/T4.3b) |
| Register | `/register` | Visitor | `POST /api/auth/register` |
| Accept invitation | `/accept-invitation?token=` (`TRAINER_PORTAL` flag; not indexed) | Invited trainer | `POST /api/auth/accept-invitation` |
| Verify email | `/verify-email?token=` | Visitor | `POST /api/auth/verify-email`, `POST /api/auth/verify-email/resend` |
| Forgot password | `/forgot-password` | Visitor | `POST /api/auth/forgot-password` |
| Reset password | `/reset-password?token=` | Visitor | `POST /api/auth/reset-password` |

## Student account (`/[locale]/(account)/...`, student session)

| Page | Route | Access | API |
| --- | --- | --- | --- |
| Account profile | `/account` | Student | `GET /api/auth/me`, `GET /api/me/profile`, `PATCH /api/me/profile`, `POST /api/uploads/profile-photo`, `PUT /api/me/photo`, `POST /api/auth/logout` |
| My enrollments | `/account/enrollments` | Student | `GET /api/me/enrollments` (newest first, confirmed/pending/cancelled) |
| My membership | `/account/membership` (`MEMBERSHIP` flag, else 404) | Student | `GET /api/me/membership`, `POST /api/me/membership/renew`, `POST /api/me/membership/cancel`, `GET /api/me/payments?type=membership` |
| My payments | `/account/payments` (`PAYMENTS` flag, else 404; `?page=`) | Student | `GET /api/me/payments`, `GET /api/payments/:id/documents/:documentId` |
| My certificates | `/account/certificates` (`CERTIFICATES` flag, else 404; `?page=`) | Student | `GET /api/me/certificates`, `GET /api/certificates/:number/pdf` |
| Link guest enrollments | `/account/link-enrollment` | Student | `POST /api/me/link-enrollments/request` (emails 6-digit OTP, 10-minute expiry), `POST /api/me/link-enrollments/confirm` (D6) |

## Online LMS (`/[locale]/(learn)/...`, student session, `LMS` flag, else 404)

The site header with its own menu (My learning, Library, Certificates), no footer (D58). On mocks.

| Page | Route | Access | API |
| --- | --- | --- | --- |
| My learning | `/learn` (`?show=in-progress\|completed`) | Student | `GET /api/me/learning` |
| Video course library | `/learn/library` (`?q, category, access=open`) | Student | `GET /api/me/online-courses` |
| Video course | `/learn/courses/[code]` | Student | `GET /api/me/online-courses/:code` |
| Lesson player | `/learn/courses/[code]/lessons/[id]` | Student | `GET /api/me/online-courses/:code/lessons/:lessonId`, `PUT .../progress`, `GET .../files/:fileId`, `GET /api/me/online-courses/:code` (when locked) |
| Module and final quiz | `/learn/courses/[code]/quizzes/[id]` | Student | `GET /api/me/online-courses/:code/quizzes/:quizId`, `POST .../attempts`, `PUT .../attempts/:attemptId`, `POST .../attempts/:attemptId/submit`, `GET /api/me/online-courses/:code` (when closed) |
| Pay for a video course | `/learn/courses/[code]/checkout` (`PAYMENTS` flag too) | Student | `GET /api/me/online-courses/:code`, `POST /api/me/online-courses/:code/order`, `GET /api/pay/:payToken`, `POST /api/payments`, `POST /api/payments/transfer`, `POST /api/uploads/payment-proof` |
| Pay for the learning pass | `/learn/pass/checkout` (`PAYMENTS` flag too) | Student | `GET /api/me/online-courses`, `POST /api/me/learning-pass/order`, and the payment endpoints above |
| Learning pass | `/learn/pass` | Student | `GET /api/me/online-courses`, `GET /api/membership/plan` (`MEMBERSHIP` flag) |
| Certificates | `/learn/certificates` | Student | `GET /api/me/learning/certificates`, `GET /api/certificates/:number/pdf`, `GET /api/verify/:token` (check link) |

## Admin portal (`/admin/...`, staff session, English only)

| Page | Route | Access | API |
| --- | --- | --- | --- |
| Dashboard | `/admin` | Admin, Coordinator | `GET /api/admin/dashboard` (today/this month counts in Cambodia time, latest 5 registrations, up to 5 offerings closing soon) |
| Registrations list | `/admin/registrations` (`?course, status, from, to, q`) | Admin, Coordinator | `GET /api/admin/registrations`; search and CSV export in the browser |
| Registration detail | `/admin/registrations/[reference]` | Admin, Coordinator | `GET /api/admin/registrations/:reference`, `PATCH /api/admin/registrations/:reference` (`confirmed` / `cancelled`) |
| Courses and webinars | `/admin/courses` | Admin, Coordinator | `GET /api/admin/courses` |
| New course | `/admin/courses/new` | Admin, Coordinator | `POST /api/admin/courses` (always saves as draft), `GET /api/admin/courses/code-preview`, `GET /api/admin/trainers` (trainer select) |
| Edit course | `/admin/courses/[id]` | Admin, Coordinator (drafts only for Coordinator); Admin publishes/archives/deletes (D4) | `GET/PATCH/DELETE /api/admin/courses/:id`, `POST .../publish`, `POST .../archive`, `GET /api/admin/courses/code-preview` |
| Students list | `/admin/students` (`?q=`) | Admin, Coordinator | `GET /api/admin/students`; search and CSV export in the browser |
| Student detail | `/admin/students/[studentId]` | Admin, Coordinator | `GET /api/admin/students/:studentId` (profile + enrollment history; attendance rate with `TRAINER_PORTAL` on) |
| Trainers list | `/admin/trainers` | Admin, Coordinator | `GET /api/admin/trainers`; CSV export in the browser |
| New trainer | `/admin/trainers/new` | Admin, Coordinator | `POST /api/admin/trainers`, `POST /api/admin/uploads/trainer-photo` (presigned upload) |
| Edit trainer | `/admin/trainers/[id]` | Admin, Coordinator | `GET/PATCH/DELETE /api/admin/trainers/:id`, `POST /api/admin/uploads/trainer-photo` |
| Events calendar and list | `/admin/events` (`?view, month, q`) | Admin, Coordinator | `GET /api/admin/events`, `GET /api/admin/courses` (webinars), `GET /api/admin/trainers` |
| New event | `/admin/events/new` | Admin, Coordinator | `POST /api/admin/events` (slug generated on create) |
| Edit event | `/admin/events/[id]` | Admin, Coordinator | `GET/PATCH/DELETE /api/admin/events/:id` |
| Inquiries inbox | `/admin/inquiries` (`?id, status, q`); `/admin/inquiries/[id]` redirects here | Admin, Coordinator | `GET /api/admin/inquiries`, `PATCH /api/admin/inquiries/:id` (`open` / `closed`); search and CSV export in the browser |
| Reports | `/admin/reports` (`?from, to, category, groupBy, q`) | Admin, Coordinator | `GET /api/admin/reports`; CSV exports in the browser. With `TRAINER_PORTAL` on, `?view=attendance` shows `GET /api/admin/reports/attendance`; with `CERTIFICATES` on, `?view=certificates` shows `GET /api/admin/reports/certificates`; with `MEMBERSHIP` on, `?view=memberships` (Admin only) shows `GET /api/admin/reports/memberships` |
| Users | `/admin/users` | Admin only (others blocked by sidebar + path guard + API 403) | `GET/POST /api/admin/users`, `DELETE /api/admin/users/:id` |

### Phase 2 admin sections (P2.0-08)

Built on mocks. Each needs its flag (`frontend/src/lib/features.ts`) and role (`frontend/src/lib/auth/permissions.ts`). `/admin` sends roles without a dashboard to their first section. APIs are in `docs/api-contract.md`.

| Section | Route | Access | Flag |
| --- | --- | --- | --- |
| Batches | the Batches tab of `/admin/courses` (`?view=batches`, `progress, category, trainer, from, to`), `/admin/batches/[id]` (also marks attendance and results, `?session`) | Admin, Coordinator | `TRAINER_PORTAL` |
| My batches | `/admin/my-batches`, `/admin/my-batches/[id]` | Trainer | `TRAINER_PORTAL` |
| Payments | `/admin/payments` (`?q, type, status, method, course, from, to`), `/admin/payments/[id]` | Finance, Admin (read-only) | `PAYMENTS` |
| Reconciliation | `/admin/payments/reconciliation`, `/admin/payments/reconciliation/[id]` | Finance, Admin (read-only) | `PAYMENTS` |
| Finance report | `/admin/payments/reports` | Finance, Admin | `PAYMENTS` |
| Memberships | `/admin/memberships` | Admin | `MEMBERSHIP` |
| Discount codes | `/admin/promotions` | Admin | `PROMOTIONS` |
| Automatic promotions | `/admin/promotions/automatic`, `/admin/promotions/new`, `/admin/promotions/[id]` | Admin | `PROMOTIONS` |
| Group registrations | `/admin/promotions/groups`, `/admin/promotions/groups/[id]` | Admin | `PROMOTIONS` |
| Certificates | `/admin/certificates` | Admin, Coordinator (read-only) | `CERTIFICATES` |
| Online courses | `/admin/online-courses` (`?status`), `/admin/online-courses/[code]` (`?tab=lessons, quiz, completion, access`), `/admin/online-courses/[code]/results`, `/admin/online-courses/[code]/students` (`?q, page`), `/admin/online-courses/[code]/students/[studentId]` | Trainer (own courses), Coordinator, Admin | `LMS` |
| Course access | `/admin/course-access` (`?q, status, open`) | Admin | `LMS` |
| Settings and audit log | `/admin/settings` (`?tab=general, roles, pricing, notifications, audit`) | Admin | `SYSTEM` |
| KPI dashboard (D63) | `/admin/kpis` (`?from, to`) | Admin | `KPI` |

## Developer pages (`/dev/..., development only)

| Page / route | Access | Purpose |
| --- | --- | --- |
| `/dev/tokens` | Dev only (404 in production) | Design tokens reference (T0.5) |
| `/dev/mock-*` | Dev mock mode only | In-memory mock stores (`mock-courses`, `mock-events`, `mock-inquiries`, `mock-registrations`, `mock-staff`, `mock-trainers`) shared by MSW handlers and admin screens |

## API proxy

In development Next.js rewrites `/api/*` to `API_PROXY_TARGET` (default `http://localhost:3001`, T0.7) so cookies stay same-origin. In staging and production Caddy serves the frontend and proxies `/api/*` to the backend on the same origin (T5.14).
