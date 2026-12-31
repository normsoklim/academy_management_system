# API contract

Source of truth for every endpoint between `frontend/` and `backend/`. Written in T0.10 (v0) and T4.1 (v1); approved by both in a PR.

## Conventions

- Base path: `/api/v1`. The headings below still say `/api/...` and `/api/admin/...`; the site now calls the same endpoints under `/api/v1/` without `/admin/`. Changed names: `/me/profile` is `/auth/me`, `/admin/registrations` is `/enrollments`, `POST /me/membership` is `/memberships/purchase`, `/auth/verify-email/resend` is `/auth/resend-verification`.
- Status of each endpoint: `draft`, `agreed` or `ready` (frontend uses MSW mocks until `ready`).
- JSON request and response bodies unless noted. Errors are JSON `{ "code": "..." }` or field errors `{ "errors": { "<field>": "<key>" } }`.
- Session cookies: `aa_access` (15 minutes) and `aa_refresh` (rotating, hashed in DB; `remember` controls lifetime). Both `httpOnly`, `Secure`, `SameSite=Lax`, **`Path=/`** so the frontend proxy and middleware can see a session on `/account` and `/admin`. Tokens never reach JavaScript. Any protected endpoint returns 401 when the access token is expired so the client can refresh once.
- Field-error keys are the Zod messages in the frontend schema named per endpoint (`Auth.errors`, `Enroll.errors`, `Account.errors`); the frontend maps keys to localized messages.
- Phase 2 endpoints (P2.0-06) follow the Phase 1 sections. What Phase 2 changes in Phase 1 endpoints is listed once, under "Phase 2 changes to Phase 1 endpoints".

## Endpoint template

```
### METHOD /api/path
Status: draft
Auth: public | student | coordinator | admin
Request: params, query, body
Response: 200 shape
Errors: code and meaning
```

## Phase 1 public content endpoints (T2.1, T2.2, T2.4b draft)

> Status: endpoints below are **draft**. Frontend proposal from T2.1, T2.2 and T2.4b; backend to review, complete and mark `agreed`/`ready`. Public, no auth. Lists return the object wrappers the frontend expects; public pages continue to read local fixtures until the backend endpoints are ready (T2.10, T3.8).

### GET /api/events

Status: draft
Auth: public
Request: none.
Response: `200 { "events": [{ "slug", "title", "category": "AI"|"LAW"|"TAX"|"HR"|"IT"|"BUS", "type", "startsAt", "endsAt", "venue", "summary", "description": string[] }] }`. Upcoming events first (soonest first), then past events (most recent first). Deleted events are excluded.

### GET /api/trainers

Status: draft
Auth: public
Request: none.
Response: `200 { "trainers": [{ "id": "TRN-YYYY-NNNNN", "name", "category", "headline", "role", "expertise", "photoUrl": string|null }] }`. Public fields only (no email or phone); deleted trainers excluded.

### GET /api/events/:slug

Status: draft
Auth: public
Response: `200 { "event": Event }` with the fields of one item from `GET /api/events`.
Errors: `404 { "code": "event_not_found" }` (unknown or deleted).

### GET /api/trainers/:id

Status: draft
Auth: public
Response: `200 { "trainer": { ...fields from GET /api/trainers, "bio", "credentials": string[], "courses": [{ "code", "title" }] } }`. `courses` lists published offerings only. No email or phone.
Errors: `404 { "code": "trainer_not_found" }`.

### GET /api/courses

Status: draft
Auth: public
Request: `featured=true` for the Home hero (the featured published offering, if any), or the catalog filters, all optional: `q`, `category` (`AI|LAW|TAX|HR|IT|BUS`), `format` (`in_person|hybrid|online_live`), `level` (repeatable: `preliminary|intermediate|advanced|expert`), `duration` (repeatable: `short|long`), `from`, `to` (`YYYY-MM-DD`), `minFee`, `maxFee`, `trainer` (`TRN-YYYY-NNNNN`), `lang` (repeatable: `km|en|km_en`), `audience` (repeatable: `sme|startup|owner`), `avail` (repeatable: `open|few|waitlist|certificate`), `sort` (`start|newest|fee|code`), `page` (9 per page). Unknown or malformed values are ignored; `page` is clamped.
Response: `200 { "courses": CourseItem[], "total", "page", "totalPages", "categoryCounts": { "AI": n, ... } }`.
`CourseItem`: `{ code, title, category, level, part: 1|2|3|null, durationKind: "short"|"long", durationLabel, mode, startsAt, endsAt, deadline, venue, trainer: { id, name }|null, fee, status: "open"|"few"|"waitlist"|"closed", seatsLeft: number|null, language, audience: string[], certificate, summary }`. The Home hero only needs `code` and `title`.
Notes: only published, non-deleted offerings. **The API sets `status` to `closed` once `deadline` has passed**; the frontend shows the status it receives and does not compare dates. The `waitlist` filter also returns closed offerings.

### GET /api/courses/:code

Status: draft
Auth: public
Response: `200 { "course": { ...CourseItem, "trainer": { id, name, role, expertise }|null, "objectives": [{ title, text }], "agenda": [{ time, title, text }], "skills": string[], "outline": [{ title, text, topics: string[] }], "audiences": string[], "batches": [{ code, startsAt, endsAt, durationLabel, deadline, status, seatsLeft }] } }`. `agenda` is for webinars (`mode: "online_live"`), `outline` for every other course: its modules in order. `skills` (short names, 12 at most) and `outline` are proposed in D61 and saved by staff (D62); an empty list hides the section. `GET /api/courses` does not send these four lists. `batches` are the other offerings of the same course.
Errors: `404 { "code": "course_not_found" }` (unknown, draft, archived or deleted).

### POST /api/inquiries

Status: draft
Auth: public
Request: `{ name, email, phone, topic: "training"|"events"|"membership"|"corporate"|"other", message, locale: "en"|"km" }`. `phone` may be an empty string.
Response: `201 { "id": "INQ-YYYY-NNNNN" }`. Stored as an open inquiry for `GET /api/admin/inquiries`; sends the Academy notification (T5.9).
Errors: `400 { "errors": { field: key } }` with keys `nameRequired`, `nameTooLong`, `emailInvalid`, `phoneInvalid`, `topicRequired`, `messageTooShort`, `messageTooLong`; `429` rate limited.

---

## Phase 1 auth, account and enrollment endpoints (T4.1 draft)

> Status: all endpoints below are **draft** — frontend proposal from T4.3, T4.4, T4.6, T4.8 and T4.9; backend to review, complete and mark `agreed`/`ready`.

### POST /api/auth/register

Status: draft
Auth: public
Request: `{ name, email, password, linkGuestEnrollments: boolean, locale: "en" | "km" }`
Response: `202` empty body for both new and existing email addresses. For an existing email, send the account owner a notice instead of creating a duplicate. When `linkGuestEnrollments` is true, start the T4.9 email OTP flow after the email is verified.
Errors: `400 { "errors": { field: key } }` with keys `nameRequired`, `tooLong`, `emailInvalid`, `passwordTooShort`, `passwordTooLong`; `429` rate limited.

### POST /api/auth/login

Status: draft
Auth: public
Request: `{ email, password, remember: boolean }`
Response: `200 { "user": { "id", "name", "email", "role" } }` and sets both session cookies; `remember` sets the refresh-cookie lifetime, capped at 7 days so everyone signs in at least weekly.
Errors: `400` field errors (`emailInvalid`, `passwordRequired`); `401 { "code": "invalid_credentials" }`; `403 { "code": "email_not_verified" }` (show a resend link); `429 { "code": "too_many_attempts" }`.

Staff accounts (`coordinator`, `finance`, `trainer`, `admin`) sign in only with their assigned email and password. Google sign-in matches or creates a student account and never opens a staff session, even when the Google email belongs to a staff account.

### POST /api/auth/refresh

Status: draft
Auth: refresh cookie
Request: empty body
Response: `200` empty body and rotates the refresh token, setting fresh cookies.
Errors: `401 { "code": "unauthorized" }`; clears cookies.

### POST /api/auth/logout

Status: draft
Auth: session, or the refresh cookie alone
Request: `{}`
Response: `200` empty body; revokes the refresh token and clears both cookies. Should also work when only `aa_access` has expired; the frontend refreshes once on a 401 and retries.

### POST /api/auth/change-password

Status: draft
Auth: session (staff change their own password from the admin portal)
Request: `{ currentPassword, newPassword }`
Response: `200` empty body; stores the new password hash and revokes other sessions.
Errors: `400 { "errors": { field: key } }` with keys `passwordRequired`, `passwordTooShort`, `passwordTooLong`, `currentPasswordInvalid`; `401 { "code": "unauthorized" }`; `403 { "code": "forbidden" }`; `429 { "code": "too_many_attempts" }`.

### GET /api/auth/me

Status: draft
Auth: session
Request: none
Response: `200 { "user": { "id", "name", "email", "role": "student" | "coordinator" | "admin", "photoUrl": string|null } }`. `photoUrl` is the picture of a student (see `PUT /api/me/photo`); staff accounts leave it out.
Errors: `401 { "code": "unauthorized" }`.

### POST /api/auth/verify-email

Status: draft
Auth: public (one-time token from the email)
Request: `{ token }`
Response: `200` empty body.
Errors: `400 { "code": "token_invalid" }` (expired, already used or unknown; verify links last 24 hours).

### POST /api/auth/verify-email/resend

Status: draft
Auth: public
Request: `{ email, locale }`
Response: `202` empty body always (no account enumeration).
Errors: `429` rate limited.

### POST /api/auth/forgot-password

Status: draft
Auth: public
Request: `{ email, locale }`
Response: `202` empty body always (no account enumeration).
Errors: `429` rate limited.

### POST /api/auth/reset-password

Status: draft
Auth: public (one-time token from the email)
Request: `{ token, password }`
Response: `200` empty body.
Errors: `400 { "errors": { password: key } }` (`passwordTooShort`, `passwordTooLong`); `400 { "code": "token_invalid" }` (expired, already used or unknown; reset links last 1 hour).

### GET /api/auth/google

Status: draft
Auth: public
Request: query `locale` (`en` | `km`, default `en`) and optional same-site `next` path.
Response: redirects to Google OAuth. The callback creates or matches the account by verified Google email (then D5 guest-enrollment matching applies), sets the same session cookies and redirects to `next` (same-site paths only) or `/<locale>`.
Errors: failures or cancellation redirect to `/<locale>/login?error=google`.

### POST /api/enrollments

Status: draft
Auth: public, or optional student session
Request: `{ courseCode, name, email, phone, organization, position, locale }`. Signed-in students are identified by the session; never take identity from the body email.
Response: `201 { "reference": "ENR-YYYY-NNNNNN", "studentId": "STU-YYYY-NNNNN" }` (student IDs are 5 digits per the domain rule, e.g. `STU-2026-00001`). Checks the offering is published, the deadline has not passed, capacity/waitlist and duplicate enrollment. Creates or matches a Student by verified email (D5; `STU-` issued at first enrollment), sends the confirmation email and stores `paymentStatus: "not_required"` in Phase 1.
Errors: `400 { "errors": { field: key } }` with keys `courseRequired`, `nameRequired`, `nameTooLong`, `emailInvalid`, `phoneRequired`, `phoneInvalid`, `organizationTooLong`, `positionTooLong`; `404 { "code": "course_not_found" }`; `403 { "code": "forbidden" }` for a staff session (Coordinators and Admins do not enroll); `409 { "code": "already_enrolled" | "course_full" | "registration_closed" }`.

### GET /api/me/profile

Status: draft
Auth: student session
Request: none
Response: `200 { "profile": { "studentId", "name", "email", "phone", "organization", "position" } }`. For a student with no saved profile yet return empty strings for the editable fields, or 404 (the frontend tolerates both).
Errors: `401 { "code": "unauthorized" }`; `403 { "code": "forbidden" }` for staff accounts, as on every `/api/me/*` endpoint.

### PATCH /api/me/profile

Status: draft
Auth: student session
Request: `{ name, phone, organization, position }` (email and `studentId` are read-only here).
Response: `200 { "profile": { "studentId", "name", "email", "phone", "organization", "position" } }`
Errors: `400 { "errors": { field: key } }` with keys `nameRequired`, `nameTooLong`, `phoneRequired`, `phoneInvalid`, `organizationTooLong`, `positionTooLong`; `401`.

### POST /api/uploads/profile-photo

Status: draft
Auth: student session
Request: `{ contentType: "image/jpeg"|"image/png"|"image/webp", size }` (size in bytes, at most 2 MB)
Response: `200 { "uploadUrl", "photoUrl" }`. The browser `PUT`s the file to `uploadUrl`, as with trainer photos, and then saves `photoUrl` with `PUT /api/me/photo`.
Errors: `400 { "code": "photo_invalid" }`; `401`; `403 { "code": "forbidden" }` for staff accounts; `429` rate limited.

### PUT /api/me/photo

Status: draft
Auth: student session
Request: `{ photoUrl: string|null }`. Null removes the picture.
Response: `200 { "photoUrl": string|null }`
Errors: `400 { "code": "photo_invalid" }`; `401`; `403 { "code": "forbidden" }` for staff accounts.
Notes: accept only a URL that `POST /api/uploads/profile-photo` gave to this same student, never any other address. Check that the stored file really is an image, and save a copy without its metadata, which can hold the place where it was taken. The copy gets a new random address, which is the `photoUrl` of the answer; delete the uploaded file, and any upload that is not saved within a day. Delete the old picture when it is replaced or removed, and with the account. No staff or public answer holds the address, but whoever has the link can open the picture.

### GET /api/me/enrollments

Status: draft
Auth: student session
Request: none
Response: `200 { "enrollments": [{ "reference", "courseCode", "courseTitle", "category", "mode", "startsAt", "endsAt", "venue", "fee", "status", "enrolledAt" }] }` where `category` is `AI | LAW | TAX | HR | IT | BUS`, `mode` is `in_person | hybrid | online_live`, and `status` is `confirmed | pending | cancelled`. Newest first.
Errors: `401 { "code": "unauthorized" }`.

### POST /api/me/link-enrollments/request

Status: draft
Auth: student session
Request: `{}`
Response: `200 { "sentTo": email, "expiresInSeconds": 600 }`; emails a 6-digit OTP to the account email (D6).
Errors: `401`; `429 { "code": "too_many_requests" }`.

### POST /api/me/link-enrollments/confirm

Status: draft
Auth: student session
Request: `{ code: "123456" }`
Response: `200 { "linked": number }`; links every past guest enrollment whose verified email matches the account email and keeps the same `STU-` ID.
Errors: `400 { "errors": { code: "codeInvalid" } }`; `400 { "code": "otp_invalid" | "otp_expired" }`; `429 { "code": "too_many_attempts" | "too_many_requests" }`; `401`. OTPs expire after 10 minutes and allow 5 tries.

---

## Phase 1 admin users endpoints (T5.2 draft)

> Status: endpoints below are **draft** — frontend proposal from T5.2; backend to review, complete and mark `agreed`/`ready`.

### GET /api/admin/users

Status: draft
Auth: admin
Request: none
Response: `200 { "users": [{ "id", "name", "email", "role": "coordinator" | "admin", "createdAt" }] }`. Staff accounts only (Coordinators and the one Admin, D57), newest first; students are not listed.
Errors: `401 { "code": "unauthorized" }`; `403 { "code": "forbidden" }` for students and Coordinators.

### POST /api/admin/users

Status: draft
Auth: admin
Request: `{ email, role: "coordinator" | "finance" }`. The Administrator assigns only the email and role; no name or password is sent. There is exactly one `admin` account from Phase 1 on (D57), so `admin` is refused.
Response: `201 { "user": { "id", "name", "email", "role", "createdAt" } }`. Creates the staff account (`name` is empty until the staff member accepts the invitation) and emails them a link to set their password. Staff sign in only with this email and password, never with Google. Email is stored lower-case and must be unique across active accounts (staff and students); an email freed by `DELETE /api/admin/users/:id` can be reused.
Errors: `400 { "errors": { field: key } }` with keys `emailInvalid`, `roleInvalid`; `409 { "code": "email_taken" }`; `401 { "code": "unauthorized" }`; `403 { "code": "forbidden" }` for students and Coordinators; `403 { "code": "role_not_allowed" }` for any role this endpoint may not create.

### DELETE /api/admin/users/:id

Status: draft
Auth: admin
Request: path `id`
Response: `200` empty body; deletes the staff account and revokes their sessions so they can no longer sign in. The Admin account cannot be deleted.
Errors: `401 { "code": "unauthorized" }`; `403 { "code": "forbidden" }` for students and Coordinators; `404 { "code": "user_not_found" }`; `409 { "code": "cannot_delete_self" }`.

---

## Phase 1 admin courses endpoints (T5.4 draft for T5.3)

> Status: endpoints below are **draft**. Frontend proposal from T5.4; backend to review, complete and mark `agreed`/`ready`. Roles follow D4: Admins and Coordinators read, create and edit drafts; only Admins edit published courses, publish, archive and delete. A webinar is a course with `mode: "online_live"` (D3).

`AdminCourse`: `{ id, code, title, category: "AI"|"LAW"|"TAX"|"HR"|"IT"|"BUS", level: "preliminary"|"intermediate"|"advanced"|"expert", part: 1|2|3|null, mode: "in_person"|"hybrid"|"online_live", durationKind: "short"|"long", durationLabel, startsAt, endsAt, deadline, capacity, trainerId: "TRN-YYYY-NNNNN"|null, venue, fee, language: "km"|"en"|"km_en", audience: ("sme"|"startup"|"owner")[], certificate, summary, objectives: [{ title, text }], skills: string[], outline: [{ title, text, topics: string[] }], agenda: [{ time: "HH:mm", title, text }], status: "draft"|"published"|"archived", createdAt, updatedAt }`. Times are ISO 8601 with offset (Cambodia `+07:00`). `part` is required for preliminary and null otherwise. Fee is USD (D8).

`CourseInput` (create and update body): every `AdminCourse` field except `id`, `code`, `status`, `createdAt`, `updatedAt`. Validation errors use `400 { "errors": { field: key } }` with keys `titleRequired`, `titleTooLong`, `categoryInvalid`, `levelInvalid`, `partInvalid`, `modeInvalid`, `durationKindInvalid`, `durationLabelRequired`, `durationLabelTooLong`, `languageInvalid`, `audienceRequired`, `certificateInvalid`, `feeInvalid`, `summaryRequired`, `summaryTooLong`, `startsAtRequired`, `startsAtInvalid`, `endsAtRequired`, `endsAtInvalid`, `endsAtBeforeStart`, `deadlineRequired`, `deadlineInvalid`, `deadlineAfterStart`, `capacityInvalid`, `trainerInvalid`, `venueRequired`, `venueTooLong`.

Course page text (D62, proposed): `objectives` (at most 8), `skills` (12), `outline` (20 modules, 12 `topics` each) and `agenda` (20). Titles, skills and topics are 1 to 120 characters, `text` 1 to 500; the server trims them. Plain text, never HTML. All four are always in the response, `[]` when empty, also for older rows. Each must be in every `CourseInput`: a missing list answers `400`, it is never read as `[]`. The API accepts both `outline` and `agenda`; the page shows the agenda for webinars and the outline for other courses. Each list has one error, on its own name: `contentRequired` (not sent), `contentTitleRequired`, `contentTitleTooLong`, `contentTextRequired`, `contentTextTooLong`, `agendaTimeInvalid`, `linesTooLong`, `tooManyItems`. The text belongs to one batch: a new batch gets a copy.

All endpoints: `401 { "code": "unauthorized" }` signed out; `403 { "code": "forbidden" }` for students (and for Coordinators where noted).

### GET /api/admin/courses

Status: draft
Auth: admin, coordinator
Response: `200 { "courses": AdminCourse[] }`, every status except deleted, newest first.

### GET /api/admin/courses/code-preview

Status: draft
Auth: admin, coordinator
Request: query `category`, `level`, `year` (four-digit start year), `part` (preliminary only)
Response: `200 { "code": "AI2703-201" }`, the next unused code for that category and year (batch = highest batch in that category and year + 1, counting archived and deleted courses). A preview only; the code is assigned on save.
Errors: `400 { "code": "invalid_query" }`.

### GET /api/admin/courses/:id

Status: draft
Auth: admin, coordinator
Response: `200 { "course": AdminCourse }`.
Errors: `404 { "code": "course_not_found" }` (also for deleted courses).

### POST /api/admin/courses

Status: draft
Auth: admin, coordinator
Request: `CourseInput`
Response: `201 { "course": AdminCourse }` with `status: "draft"` and a generated unique `code` (D1; DB unique constraint is the final check, retry on collision).

### PATCH /api/admin/courses/:id

Status: draft
Auth: admin (draft or published), coordinator (draft only)
Request: `CourseInput` (full replacement)
Response: `200 { "course": AdminCourse }`. A draft whose category, level, part or start year changes gets a new code; the old one stays reserved. A published course keeps its code.
Errors: `403 { "code": "forbidden" }` for Coordinators on published or archived courses and for anyone on archived courses; `404 { "code": "course_not_found" }`; `409 { "code": "code_locked" }` if category, level or part changes on a published course.

### POST /api/admin/courses/:id/publish

Status: draft
Auth: admin
Response: `200 { "course": AdminCourse }` with `status: "published"`.
Errors: `403` for Coordinators; `404 { "code": "course_not_found" }`; `409 { "code": "invalid_status" }` unless the course is a draft.

### POST /api/admin/courses/:id/archive

Status: draft
Auth: admin
Response: `200 { "course": AdminCourse }` with `status: "archived"`; hidden from the public catalog, enrollments kept, read-only afterwards.
Errors: `403` for Coordinators; `404 { "code": "course_not_found" }`; `409 { "code": "invalid_status" }` if already archived.

### DELETE /api/admin/courses/:id

Status: draft
Auth: admin
Response: `200` empty body. Soft delete: the course disappears from admin and public lists, and its code stays reserved forever.
Errors: `403` for Coordinators; `404 { "code": "course_not_found" }`.

---

## Phase 1 admin trainers endpoints (T5.5 draft)

> Status: endpoints below are **draft**. Frontend proposal from T5.5; backend to review, complete and mark `agreed`/`ready`. Admins and Coordinators manage trainers (PLAN permissions table).

`AdminTrainer`: `{ id: "TRN-YYYY-NNNNN", name, category: "AI"|"LAW"|"TAX"|"HR"|"IT"|"BUS", headline, role, expertise, bio, credentials: string[], photoUrl: string|null, createdAt, updatedAt }`.

`TrainerInput` (create and update body): every `AdminTrainer` field except `id`, `createdAt`, `updatedAt`. Limits: name 120, headline 150, role 120, expertise 400, bio 2000, up to 10 credentials of 200 characters; `photoUrl` must be a URL returned by the upload endpoint. Validation errors use `400 { "errors": { field: key } }` with keys `nameRequired`, `nameTooLong`, `categoryInvalid`, `headlineRequired`, `headlineTooLong`, `roleRequired`, `roleTooLong`, `expertiseRequired`, `expertiseTooLong`, `bioRequired`, `bioTooLong`, `credentialsTooMany`, `credentialTooLong`, `photoUrlInvalid`.

All endpoints: `401 { "code": "unauthorized" }` signed out; `403 { "code": "forbidden" }` for students.

### GET /api/admin/trainers

Status: draft
Auth: admin, coordinator
Response: `200 { "trainers": AdminTrainer[] }`, deleted trainers excluded, sorted by name.

### GET /api/admin/trainers/:id

Status: draft
Auth: admin, coordinator
Response: `200 { "trainer": AdminTrainer }`.
Errors: `404 { "code": "trainer_not_found" }` (also for deleted trainers).

### POST /api/admin/trainers

Status: draft
Auth: admin, coordinator
Request: `TrainerInput`
Response: `201 { "trainer": AdminTrainer }` with a generated `TRN-YYYY-NNNNN` ID (unique, never reused).

### PATCH /api/admin/trainers/:id

Status: draft
Auth: admin, coordinator
Request: `TrainerInput` (full replacement)
Response: `200 { "trainer": AdminTrainer }`.
Errors: `404 { "code": "trainer_not_found" }`.

### DELETE /api/admin/trainers/:id

Status: draft
Auth: admin, coordinator
Response: `200` empty body. Soft delete: hidden from admin and public lists; the ID stays reserved.
Errors: `404 { "code": "trainer_not_found" }`; `409 { "code": "trainer_in_use", "courses": ["AI2601-101", ...] }` while any non-deleted course still has this trainer.

### POST /api/admin/uploads/trainer-photo

Status: draft
Auth: admin, coordinator
Request: `{ contentType: "image/jpeg"|"image/png"|"image/webp", size }` (size in bytes, at most 2 MB)
Response: `200 { "uploadUrl", "photoUrl" }`. The browser `PUT`s the file to `uploadUrl` (presigned R2/S3 URL, short expiry, content type and size enforced by the signature) and then saves `photoUrl` on the trainer.
Errors: `400 { "code": "photo_invalid" }`.

---

## Phase 1 admin registrations endpoints (T5.6 draft)

> Status: endpoints below are **draft**. Frontend proposal from T5.6; backend to review, complete and mark `agreed`/`ready`. Admins and Coordinators view and update registrations (PLAN permissions table). In Phase 1 one course code is one offering, so the course filter is also the offering filter.

`AdminRegistration`: `{ reference: "ENR-YYYY-NNNNNN", status: "pending"|"confirmed"|"cancelled", enrolledAt, updatedAt, courseCode, courseTitle, category: "AI"|"LAW"|"TAX"|"HR"|"IT"|"BUS", startsAt, studentId: "STU-YYYY-NNNNN", name, email, phone, organization, position }`. `organization` and `position` may be empty strings. Timestamps are ISO 8601.

All endpoints: `401 { "code": "unauthorized" }` signed out; `403 { "code": "forbidden" }` for students.

### GET /api/admin/registrations

Status: draft
Auth: admin, coordinator
Request: optional query `course` (course code), `status` (`pending|confirmed|cancelled`), `from` and `to` (`YYYY-MM-DD`, inclusive, compared with `enrolledAt` as a calendar day in Asia/Phnom_Penh). Unknown or malformed values are ignored.
Response: `200 { "registrations": AdminRegistration[] }`, newest `enrolledAt` first. Search by `ENR-`, name or email and CSV export run in the browser on this list (no paging in Phase 1).

### GET /api/admin/registrations/:reference

Status: draft
Auth: admin, coordinator
Response: `200 { "registration": AdminRegistration }`.
Errors: `404 { "code": "registration_not_found" }`.

### PATCH /api/admin/registrations/:reference

Status: draft
Auth: admin, coordinator
Request: `{ status: "confirmed" | "cancelled" }`. `pending` is only set by a new enrollment.
Response: `200 { "registration": AdminRegistration }` with the new status and `updatedAt`. Written to AuditLog (who, when, old and new status). No email is sent in Phase 1 (T5.9 has no status-change template).
Errors: `400 { "errors": { "status": "statusInvalid" } }`; `404 { "code": "registration_not_found" }`; `409 { "code": "invalid_status" }` when the registration already has that status; `409 { "code": "course_full" }` when confirming would go over the offering capacity (confirmed registrations count against capacity).

---

## Phase 1 admin students endpoints (T5.7 draft)

> Status: endpoints below are **draft**. Frontend proposal from T5.7; backend to review, complete and mark `agreed`/`ready`. Admins and Coordinators view students and export CSV (PLAN permissions table). Read-only in Phase 1.

`AdminStudent`: `{ studentId: "STU-YYYY-NNNNN", name, email, phone, organization, position, createdAt, lastEnrolledAt, enrollmentCount }`. `createdAt` is when the `STU-` ID was issued (first enrollment, D5); `enrollmentCount` counts enrollments of every status. `organization` and `position` may be empty strings. Timestamps are ISO 8601.

`AdminStudentEnrollment`: `{ reference, status, enrolledAt, courseCode, courseTitle, category, startsAt }` (same meaning as in `AdminRegistration`).

All endpoints: `401 { "code": "unauthorized" }` signed out; `403 { "code": "forbidden" }` for students.

### GET /api/admin/students

Status: draft
Auth: admin, coordinator
Response: `200 { "students": AdminStudent[] }`, newest `createdAt` first. Search by `STU-`, name or email and CSV export run in the browser on this list (no paging in Phase 1).

### GET /api/admin/students/:studentId

Status: draft
Auth: admin, coordinator
Response: `200 { "student": AdminStudent, "enrollments": AdminStudentEnrollment[] }`, enrollments newest `enrolledAt` first.
Errors: `404 { "code": "student_not_found" }`.

---

## Phase 1 admin events endpoints (T5.8a draft)

> Status: endpoints below are **draft**. Frontend proposal from T5.8a; backend to review, complete and mark `agreed`/`ready`. Admins and Coordinators manage events (PLAN permissions table). Events are list and detail only, with no sign-up (D12). The public `GET /api/events` (T2.2) should read the same records.

`AdminEvent`: `{ id: "evt-YYYY-NNNNN", slug, title, category: "AI"|"LAW"|"TAX"|"HR"|"IT"|"BUS", type, startsAt, endsAt, venue, summary, description: string[], createdAt, updatedAt }`. `description` is a list of paragraphs. Timestamps are ISO 8601 with offset; the admin form enters them in Cambodia time.

`EventRequest`: `{ title, category, type, startsAt, endsAt, venue, summary, description }`. Strings are trimmed. Limits: title 120, type 40, venue 160, summary 300, description 1 to 10 paragraphs of at most 2000 characters; `endsAt` must be after `startsAt`.

Validation errors: `400 { "errors": { field: key } }` with keys `titleRequired`, `titleTooLong`, `categoryInvalid`, `typeRequired`, `typeTooLong`, `startsAtInvalid`, `endsAtInvalid`, `endsBeforeStart` (on `endsAt`), `venueRequired`, `venueTooLong`, `summaryRequired`, `summaryTooLong`, `descriptionRequired`, `descriptionTooLong`.

All endpoints: `401 { "code": "unauthorized" }` signed out; `403 { "code": "forbidden" }` for students. Every change is written to AuditLog.

### GET /api/admin/events

Status: draft
Auth: admin, coordinator
Response: `200 { "events": AdminEvent[] }`, newest `startsAt` first, deleted events left out. Search and CSV export run in the browser (no paging in Phase 1).

### GET /api/admin/events/:id

Status: draft
Auth: admin, coordinator
Response: `200 { "event": AdminEvent }`.
Errors: `404 { "code": "event_not_found" }` (also for deleted events).

### POST /api/admin/events

Status: draft
Auth: admin, coordinator
Request: `EventRequest`.
Response: `201 { "event": AdminEvent }`. The API makes the `slug` from the title and the start year in Cambodia time (`tax-updates-breakfast-talk-2027`), adding `-2`, `-3` on a clash with any existing or deleted event. The slug never changes afterwards, so shared links keep working.

### PATCH /api/admin/events/:id

Status: draft
Auth: admin, coordinator
Request: `EventRequest` (all fields). The slug is kept.
Response: `200 { "event": AdminEvent }`.
Errors: `404 { "code": "event_not_found" }`.

### DELETE /api/admin/events/:id

Status: draft
Auth: admin, coordinator
Response: `200` empty body. Soft delete: the event disappears from admin and public lists, and its slug stays reserved.
Errors: `404 { "code": "event_not_found" }`.

---

## Phase 1 admin inquiries endpoints (T5.8b draft)

> Status: endpoints below are **draft**. Frontend proposal from T5.8b; backend to review, complete and mark `agreed`/`ready`. Admins and Coordinators read and close/reopen contact form inquiries (PLAN permissions table).

`AdminInquiry`: `{ id, name, email, phone, topic: "training"|"events"|"membership"|"corporate"|"other", message, locale: "en"|"km", status: "open"|"closed", createdAt, updatedAt, closedAt: string|null }`. `phone` may be `""`. Timestamps are ISO 8601.

All endpoints: `401 { "code": "unauthorized" }` signed out; `403 { "code": "forbidden" }` for students.

### GET /api/admin/inquiries

Status: draft
Auth: admin, coordinator
Request: optional query `status` (`open|closed`), `topic` (`training|events|membership|corporate|other`). Unknown or malformed values are ignored.
Response: `200 { "inquiries": AdminInquiry[] }`, newest `createdAt` first. Search and CSV export run in the browser (no paging in Phase 1).

### GET /api/admin/inquiries/:id

Status: draft
Auth: admin, coordinator
Response: `200 { "inquiry": AdminInquiry }`.
Errors: `404 { "code": "inquiry_not_found" }`.

### PATCH /api/admin/inquiries/:id

Status: draft
Auth: admin, coordinator
Request: `{ status: "open" | "closed" }`.
Response: `200 { "inquiry": AdminInquiry }` with updated `status`, `updatedAt`, and `closedAt` (`null` when reopened). Written to AuditLog (who, when, old and new status).
Errors: `400 { "errors": { "status": "statusInvalid" } }`; `404 { "code": "inquiry_not_found" }`; `409 { "code": "invalid_status" }` when the inquiry already has that status.

---

## Phase 1 admin reports endpoint (T5.10 draft)

> Status: endpoint below is **draft**. Frontend proposal from T5.10; backend to review, complete and mark `agreed`/`ready`. Admins and Coordinators view reports (PLAN permissions table).

### GET /api/admin/reports

Status: draft
Auth: admin, coordinator
Request: optional query `from` and `to` (`YYYY-MM-DD`, inclusive, compared in Asia/Phnom_Penh), `category` (`AI|LAW|TAX|HR|IT|BUS`), `groupBy` (`month|day`, default `month`). Unknown or malformed values are ignored.
Response: `200`
`{ "summary": { totalRegistrations, confirmedRegistrations, pendingRegistrations, cancelledRegistrations, newStudents, averageFillRate: number|null }, "byPeriod": [{ period, registrations, confirmed, pending, cancelled, newStudents }], "byCategory": [{ category, registrations, confirmed, pending, cancelled }], "byCourse": [{ courseCode, courseTitle, category, startsAt, courseStatus, capacity, confirmedSeats, periodTotal, periodConfirmed, periodPending, periodCancelled, fillRate }] }`
Notes: `period` is `YYYY-MM` (`groupBy=month`) or `YYYY-MM-DD` (`groupBy=day`) in Cambodia time, sorted oldest first. `newStudents` counts `STU-` records whose first enrollment falls in the period (D5). `byCourse` excludes deleted courses and drafts without registrations; `confirmedSeats` and `fillRate` (`confirmedSeats / capacity * 100`, 1 decimal) reflect total confirmed seats against offering capacity regardless of `from`/`to`, while `periodTotal`/`periodConfirmed`/`periodPending`/`periodCancelled` respect the filters.
Errors: `401 { "code": "unauthorized" }`; `403 { "code": "forbidden" }` for students.

---

## Phase 1 admin dashboard endpoint (T5.11 draft)

> Status: endpoint below is **draft**. Frontend proposal from T5.11; backend to review, complete and mark `agreed`/`ready`. Admins and Coordinators view the dashboard (PLAN permissions table).

### GET /api/admin/dashboard

Status: draft
Auth: admin, coordinator
Request: no parameters.
Response: `200`
`{ "today": Counts, "thisMonth": Counts, "latestRegistrations": [{ reference, status, enrolledAt, courseCode, courseTitle, category, studentId, name, email }], "closingSoon": [{ id, code, title, category, mode, startsAt, deadline, capacity, confirmedSeats, fillRate }] }`
where `Counts = { registrations, confirmed, pending, cancelled, newStudents }`.
Notes: `today` counts registrations enrolled on the current calendar day and `thisMonth` those enrolled since the 1st of the current month, both in Asia/Phnom_Penh. `newStudents` counts `STU-` records whose first enrollment falls in the period (D5). `latestRegistrations` holds the 5 most recent registrations, newest first. `closingSoon` holds up to 5 published (not draft, archived or deleted) offerings whose `deadline` has not passed, soonest deadline first; `confirmedSeats` counts every confirmed registration for that course and `fillRate` is `confirmedSeats / capacity * 100` (1 decimal, `0` when capacity is 0).
Errors: `401 { "code": "unauthorized" }`; `403 { "code": "forbidden" }` for students.

---

## Phase 2 batches and sessions endpoints (P2.1-01 to P2.1-07 draft)

> Status: endpoints below are **draft**. Frontend proposal from P2.0-06; backend to review, complete and mark `agreed`/`ready`. Coordinators and Admins manage batches, sessions, trainers and rosters (Phase 2 permissions). One course code is one offering, so a batch is the operational side of an `AdminCourse`: same record, same `id`, same `code`. Create a batch with `POST /api/admin/courses` and publish it with `POST /api/admin/courses/:id/publish` (Admin only, D4).

`BatchStatus`: `"draft"|"open"|"full"|"closed"|"running"|"completed"|"cancelled"`. `AdminCourse.status` stays the catalog state (draft, published, archived); `BatchStatus` is the operational state.

| From | To | How |
|---|---|---|
| draft | open | Publish. Goes to `closed` if the deadline has passed |
| open | full | Automatic when `seatsLeft` reaches 0 |
| full | open | Automatic when a seat is freed or capacity grows |
| open, full | closed | Automatic at `deadline`, or by staff |
| closed | open | By staff, only while `deadline` is in the future. Goes to `full` if no seats are left |
| open, full, closed | running | Automatic when the first session starts (`startsAt` if there are no sessions) |
| running | completed | By staff, once every session has ended |
| open, full, closed, running | cancelled | By staff, with a reason. Final |

Seats: `confirmedSeats` counts confirmed enrollments. `heldSeats` counts `pending` enrollments that are waiting for payment (`paymentStatus` `pending` with `holdUntil` in the future) or for Finance (`pending_verification` or `under_review`, whatever `holdUntil` says) (proposed, D31). Pending `not_required` and `grandfathered` enrollments hold no seat, as in Phase 1. `seatsLeft = capacity - confirmedSeats - heldSeats`, never below 0. Every change that takes a seat checks this in a database transaction, so the last seat goes to exactly one request.

Every write below, and every automatic status change (`null` actor, as in the audit log), is written to AuditLog (who, when, old and new values).

`BatchTrainer`: `{ id: "TRN-YYYY-NNNNN", name }`.

`AdminBatch`: `{ id, code, courseTitle, category, mode, status: BatchStatus, courseStatus: "draft"|"published"|"archived", startsAt, endsAt, deadline, capacity, confirmedSeats, heldSeats, seatsLeft, venue, meetingUrl: string|null, trainers: BatchTrainer[], sessionCount, completionRules: CompletionRules, updatedAt }`. The first trainer is the lead trainer and equals `AdminCourse.trainerId`.

`Session`: `{ id, startsAt, endsAt, topic, location: string|null, meetingUrl: string|null, attendanceTaken: boolean }`. `topic` may be an empty string. A null `location` or `meetingUrl` means the batch value applies.

`TrainerOverlap`: `{ trainerId, trainerName, sessionId, startsAt, otherBatchCode, otherStartsAt }`. A warning only: the change is saved. Cancelled batches are ignored.

All endpoints: `401 { "code": "unauthorized" }` signed out; `403 { "code": "forbidden" }` for student, trainer and finance; `404 { "code": "batch_not_found" }` (also for deleted courses). Writes return `409 { "code": "invalid_status" }` when the batch is completed or cancelled, or its course is archived; a batch of an archived course can still be set to `completed` or `cancelled`.

### GET /api/admin/batches

Status: draft
Auth: coordinator, admin
Request: optional query `q` (code or title), `status` (`BatchStatus`), `category`, `trainer` (`TRN-YYYY-NNNNN`), `from` and `to` (`YYYY-MM-DD`, inclusive, compared with `startsAt` in Asia/Phnom_Penh), `page`, `pageSize` (default 20, max 100). Unknown or malformed values are ignored; `page` is clamped.
Response: `200 { "batches": AdminBatch[], "total", "page", "pageSize", "statusCounts": { "draft": n, "open": n, ... } }`, newest `startsAt` first. `statusCounts` applies every filter except `status`.

### GET /api/admin/batches/:id

Status: draft
Auth: coordinator, admin
Response: `200 { "batch": AdminBatch, "sessions": Session[], "otherBatches": [{ id, code, startsAt, status, seatsLeft }] }`. Sessions are soonest first. `otherBatches` are the other non-deleted offerings of the same course (same category, level, part and title), for the move dialog.

### PATCH /api/admin/batches/:id

Status: draft
Auth: coordinator, admin
Request: `{ startsAt, endsAt, deadline, capacity, venue, meetingUrl }` (all fields). `meetingUrl` is an `https` URL or null. Course content, fee and completion rules stay in `PATCH /api/admin/courses/:id`.
Response: `200 { "batch": AdminBatch }`. A draft whose start year changes gets a new code (Phase 1 rule); a published batch keeps its code. A capacity change can move the batch between `open` and `full`. Enrollments do not change.
Errors: `400 { "errors": { field: key } }` with the `CourseInput` keys for these fields, plus `meetingUrlInvalid`; `409 { "code": "capacity_below_seats", "seatsTaken": n }`; `409 { "code": "sessions_outside_dates" }` when an existing session would fall outside the new dates.

### POST /api/admin/batches/:id/status

Status: draft
Auth: coordinator, admin
Request: `{ status: "open"|"closed"|"completed"|"cancelled", reason? }`. `reason` is required for `cancelled`, at most 500 characters.
Response: `200 { "batch": AdminBatch }`.
Effects:
- `open`: only from `closed`. A draft opens only through `POST /api/admin/courses/:id/publish` (Admin, D4); sending any status for a draft returns `409 { "code": "invalid_status" }`.
- `open`, `closed`: start or stop new registrations. Seats and enrollments do not change.
- `completed`: seats and enrollments do not change; the certificate rules are now evaluated.
- `cancelled`: every pending and confirmed enrollment becomes `cancelled` and its seat is released. Paid enrollments are due a full refund (proposed, D16), which Finance issues with the refund endpoints. They appear in `GET /api/admin/payments?refundDue=true`. This call moves no money.

Errors: `400 { "errors": { field: key } }` with keys `statusInvalid`, `reasonRequired`, `reasonTooLong`; `409 { "code": "invalid_status" }` for a change not in the table; `409 { "code": "deadline_passed" }` when reopening; `409 { "code": "sessions_remaining" }` when completing early.

### PUT /api/admin/batches/:id/trainers

Status: draft
Auth: coordinator, admin
Request: `{ trainerIds: ["TRN-YYYY-NNNNN", ...] }`, lead trainer first, at most 10, no duplicates. An empty list removes every trainer.
Response: `200 { "batch": AdminBatch, "warnings": TrainerOverlap[] }`. A removed trainer loses access to the batch at once; marks they entered stay. Seats and enrollments do not change.
Errors: `400 { "errors": { "trainerIds": "trainerInvalid" } }`.

### POST /api/admin/batches/:id/sessions/generate

Status: draft
Auth: coordinator, admin
Request: `{ weekdays: number[], startTime, endTime, from, to, topic, location, meetingUrl, replace: boolean }`. `weekdays` uses 1 (Monday) to 7 (Sunday); times are `HH:mm` and dates `YYYY-MM-DD` in Asia/Phnom_Penh, inclusive, inside the batch dates.
Response: `201 { "sessions": Session[], "warnings": TrainerOverlap[] }` with every session of the batch. `replace: true` removes the existing sessions first, in the same transaction.
Errors: `400 { "errors": { field: key } }` with keys `weekdaysRequired`, `timeInvalid`, `endsBeforeStart`, `dateInvalid`, `outsideBatch`, `topicTooLong`, `locationTooLong`, `meetingUrlInvalid`; `400 { "code": "no_sessions" }` when the pattern matches no day; `400 { "code": "too_many_sessions" }` above 100; `409 { "code": "sessions_exist" }` without `replace`; `409 { "code": "attendance_exists" }` when `replace` would remove a session with attendance.

### POST /api/admin/batches/:id/sessions

Status: draft
Auth: coordinator, admin
Request: `SessionInput`: `{ startsAt, endsAt, topic, location, meetingUrl }`.
Response: `201 { "session": Session, "warnings": TrainerOverlap[] }`.
Errors: `400 { "errors": { field: key } }` with keys `startsAtInvalid`, `endsAtInvalid`, `endsBeforeStart`, `outsideBatch`, `topicTooLong`, `locationTooLong`, `meetingUrlInvalid`.

### PATCH /api/admin/batches/:id/sessions/:sessionId

Status: draft
Auth: coordinator, admin
Request: `SessionInput` (all fields). Changes this session only.
Response: `200 { "session": Session, "warnings": TrainerOverlap[] }`.
Errors: as for `POST`; `404 { "code": "session_not_found" }`; `409 { "code": "attendance_exists" }` when the start or end changes after attendance was taken.

### DELETE /api/admin/batches/:id/sessions/:sessionId

Status: draft
Auth: coordinator, admin
Response: `200` empty body.
Errors: `404 { "code": "session_not_found" }`; `409 { "code": "attendance_exists" }`.

### Roster

The roster is `GET /api/admin/registrations?course=<code>`; CSV export runs in the browser on that list. Cancel an enrollment with `PATCH /api/admin/registrations/:reference`.

### POST /api/admin/registrations/:reference/move

Status: draft
Auth: coordinator, admin
Request: `{ batchId }`, one of `otherBatches` with status `open`, `closed` or `running`.
Response: `200 { "registration": AdminRegistration }` with the new course code and dates. The reference, enrollment status, payment and any seat hold are kept, and the price is not recalculated. One transaction frees the old seat and takes the new one. Attendance and results stay with the old batch and do not count in the new one.
Errors: `404 { "code": "registration_not_found" }`; `400 { "errors": { "batchId": "batchInvalid" } }` (unknown, same batch or another course); `409 { "code": "course_full" }`; `409 { "code": "already_enrolled" }` when the student already has a place in the target; `409 { "code": "certificate_issued" }` while a valid certificate exists; `409 { "code": "invalid_status" }` for a cancelled enrollment or a target in another status.

---

## Phase 2 trainer access endpoints (P2.1-08, P2.1-09 draft)

> Status: endpoints below are **draft**. Frontend proposal from P2.0-06; backend to review, complete and mark `agreed`/`ready`. The Admin creates trainer accounts. A trainer sees only assigned batches: any other batch returns 404.

### GET /api/admin/trainer-accounts

Status: draft
Auth: admin
Response: `200 { "accounts": [{ trainerId, name, status: "none"|"invited"|"active", email: string|null, invitedAt: string|null, expiresAt: string|null }] }`, one row per non-deleted trainer, sorted by name.
Errors: `401 { "code": "unauthorized" }`; `403 { "code": "forbidden" }` for other roles.

### POST /api/admin/trainers/:id/invitation

Status: draft
Auth: admin
Request: `{ email, locale: "en"|"km" }`
Response: `202` empty body. Emails a one-time link that lasts 7 days. Sending again replaces the earlier link, also with a corrected email. The token has at least 128 random bits, is stored only as a hash and never appears in logs or in the response. Written to AuditLog.
Errors: `400 { "errors": { "email": "emailInvalid" } }`; `401`; `403` for other roles; `404 { "code": "trainer_not_found" }`; `409 { "code": "email_taken" }` when any active account uses the email; `409 { "code": "already_active" }` when the trainer already has an account; `429` rate limited.

### POST /api/auth/accept-invitation

Status: draft
Auth: public (one-time token from the email)
Request: `{ token, password }`
Response: `200` empty body. Creates a `trainer` account linked to the existing `TRN-` profile, with the email verified. The trainer then signs in with `POST /api/auth/login`. Written to AuditLog.
Errors: `400 { "errors": { "password": key } }` (`passwordTooShort`, `passwordTooLong`); `400 { "code": "token_invalid" }` (expired, replaced, cancelled, already used, unknown, or the trainer was deleted); `409 { "code": "email_taken" }`; `429` rate limited.

### GET /api/trainer/batches

Status: draft
Auth: trainer
Response: `200 { "batches": TrainerBatch[] }`, assigned batches except drafts, newest `startsAt` first.
`TrainerBatch`: `{ id, code, courseTitle, category, mode, status: BatchStatus, startsAt, endsAt, venue, meetingUrl: string|null, confirmedSeats, sessionCount, nextSession: { id, startsAt }|null, assessment: "none"|"pass_fail"|"score" }`.
Errors: `401 { "code": "unauthorized" }`; `403 { "code": "forbidden" }` for other roles.

### GET /api/trainer/batches/:id

Status: draft
Auth: trainer (assigned batches only)
Response: `200 { "batch": TrainerBatch, "sessions": Session[], "roster": [{ reference, name, organization }] }`. The roster holds confirmed enrollments only, sorted by name. Email, phone, position, student ID and payment data are never sent to a trainer (proposed, D30).
Errors: `401`; `403` for other roles; `404 { "code": "batch_not_found" }` (unknown, draft or not assigned).

---

## Phase 2 attendance and assessment endpoints (P2.5-01 to P2.5-05 draft)

> Status: endpoints below are **draft**. Frontend proposal from P2.0-06; backend to review, complete and mark `agreed`/`ready`. A trainer marks assigned batches only; Coordinators and Admins mark any batch. Trainer marks per session, no QR check-in (proposed, D25).

`AttendanceStatus`: `"present"|"absent"|"late"|"excused"`.

`CompletionRules`: `{ minAttendance: number, assessment: "none"|"pass_fail"|"score", passMark: number|null }`. `minAttendance` is a whole percentage, default 80 (proposed, D26). `passMark` is 0 to 100, required for `score` and null otherwise.

`AssessmentResult`: `{ score: number|null, passed: boolean }`. For `score` the API sets `passed` (`score >= passMark`).

`Eligibility`: `{ eligible: boolean, reasons: ("batch_not_completed"|"no_sessions"|"attendance_unmarked"|"attendance_below_minimum"|"assessment_missing"|"assessment_failed")[] }`. Computed by the API only (`isEligibleForCertificate()`). `reasons` is empty when eligible.

Attendance rate: attended sessions / ended sessions of the batch * 100, where `present` and `late` count as attended, and `absent`, `excused` and unmarked do not. Once a batch is completed every session has ended, so this is attended / scheduled. The API compares the unrounded value with `minAttendance` (exactly 80% passes) and returns 1 decimal, or null before the first session has ended.

Marks and results change no seat and no enrollment status. Every first entry and later edit is written to AuditLog (who, when, old and new value).

All endpoints: `401 { "code": "unauthorized" }` signed out; `403 { "code": "forbidden" }` for roles not listed; `404 { "code": "batch_not_found" }`, also for a trainer who is not assigned. Rows carry a name and organization but no contact details, for every role.

### GET /api/admin/batches/:id/sessions/:sessionId/attendance

Status: draft
Auth: trainer (assigned batches only), coordinator, admin
Response: `200 { "session": Session, "rows": [{ reference, name, organization, status: AttendanceStatus|null }] }`, confirmed enrollments sorted by name; `status` is null until marked.
Errors: `404 { "code": "session_not_found" }`.

### PATCH /api/admin/batches/:id/sessions/:sessionId/attendance

Status: draft
Auth: trainer (assigned batches only), coordinator, admin
Request: `{ marks: [{ reference, status: AttendanceStatus }] }`. Enrollments left out keep their mark. "Mark all present" is one call with every row. All marks are saved or none.
Response: `200 { "session": Session, "rows": [...] }` as in `GET`.
Errors: `400 { "errors": { "marks": "marksInvalid" } }` (empty, bad status, or a reference that is not a confirmed enrollment of this batch); `404 { "code": "session_not_found" }`; `409 { "code": "session_not_started" }` before the session's calendar day in Asia/Phnom_Penh; `409 { "code": "invalid_status" }` when the batch is a draft or cancelled. Completed batches can still be corrected.

### GET /api/admin/batches/:id/attendance

Status: draft
Auth: coordinator, admin
Response: `200 { "sessions": Session[], "rows": [{ reference, studentId, name, organization, marks: { "<sessionId>": AttendanceStatus|null }, attended, unmarked, attendanceRate: number|null }], "attendanceRate": number|null }`. The top-level rate covers the whole batch. CSV export runs in the browser.

### GET /api/admin/batches/:id/assessments

Status: draft
Auth: trainer (assigned batches only), coordinator, admin
Response: `200 { "completionRules": CompletionRules, "rows": [{ reference, name, organization, result: AssessmentResult|null }] }`, confirmed enrollments sorted by name.
Errors: `409 { "code": "assessment_not_required" }` when `assessment` is `none`.

### PATCH /api/admin/batches/:id/assessments

Status: draft
Auth: trainer (assigned batches only), coordinator, admin
Request: `{ results: [{ reference, passed }] }` for `pass_fail`, or `{ results: [{ reference, score }] }` for `score` (whole number 0 to 100). Enrollments left out keep their result. All results are saved or none.
Response: `200 { "completionRules": CompletionRules, "rows": [...] }` as in `GET`.
Errors: `400 { "errors": { "results": "resultsInvalid" } }`; `409 { "code": "assessment_not_required" }`; `409 { "code": "invalid_status" }` unless the batch is running or completed.

---

## Phase 2 certificates endpoints (P2.5-06 to P2.5-13 draft)

> Status: endpoints below are **draft**. Frontend proposal from P2.0-06; backend to review, complete and mark `agreed`/`ready`. Admins issue and revoke; Coordinators are read-only. Certificates are never edited or deleted. The template, signer and language are open (D27); English first (proposed, D27).

`AdminCertificate`: `{ number: "CERT-YYYY-NNNNN", status: "valid"|"revoked", reference, studentId, studentName, courseCode, courseTitle, kind: "batch"|"online", startsAt: string|null, endsAt: string|null, completedAt: string|null, issuedAt, issuedBy: { id, name }|null, revokedAt: string|null, revokedBy: { id, name }|null, revokeReason: string|null }`. Student name, course title, code and dates are a snapshot from the moment of issue.

Each certificate also has a random verification token of at least 128 bits, not derived from the number. It appears only in the QR code, the student's email, `GET /api/me/certificates` and `GET /api/me/learning/certificates`.

**Online courses (P3.4-07, Phase 3 draft).** These endpoints also cover online certificates, from the same number series. When a student finishes an online course, the API stores a completion once, with its own reference `CMP-YYYY-NNNNNN` (proposed format) and a snapshot of the names. It is a candidate until an Admin issues it, and again after a revocation. For `kind: "online"`, `startsAt`, `endsAt` and `attendanceRate` are null and `completedAt` is set; for a batch `completedAt` is null. `issuedBy` is null when the course issues by itself (`approveCertificates: false`, D41): then the certificate is issued in the same transaction as the completion. Switching that rule does not issue the ones that already wait. With the LMS flag off, staff lists, reports and issuing leave online courses out.

Issuing, revoking and correcting marks change no seat and no enrollment status. A later attendance or result correction does not revoke a certificate; an Admin does that.

Admin endpoints: `401 { "code": "unauthorized" }` signed out; `403 { "code": "forbidden" }` for roles not listed.

### GET /api/admin/certificates/candidates

Status: draft
Auth: coordinator, admin
Request: optional query `course` (course code), `q` (name, `STU-` or `ENR-`), `eligible` (`true|false`), `page`, `pageSize` (default 20, max 100). Unknown or malformed values are ignored; `page` is clamped.
Response: `200 { "candidates": [{ reference, studentId, name, courseCode, courseTitle, kind, endsAt: string|null, completedAt: string|null, attendanceRate: number|null, assessment: AssessmentResult|null, eligibility: Eligibility }], "total", "page", "pageSize" }`, latest `endsAt` or `completedAt` first. Holds confirmed enrollments in completed batches of courses with `certificate: true` that have no valid certificate, and finished online courses without one.

### POST /api/admin/certificates

Status: draft
Auth: admin
Request: `{ references: ["ENR-YYYY-NNNNNN" or "CMP-YYYY-NNNNNN", ...] }`, 1 to 100. Sending this request is the Admin's approval, so the screen asks for confirmation first.
Response: `201 { "certificates": AdminCertificate[] }`. The API checks again that each reference is a candidate (confirmed enrollment, completed batch, course with `certificate: true`) and is eligible, takes numbers from a locked yearly sequence and issues all or none. Each student is emailed the verification link with the PDF attached. Written to AuditLog.
Errors: `400 { "errors": { "references": "referencesInvalid" } }`; `409 { "code": "not_eligible", "references": [...] }` when any reference fails one of these checks; `409 { "code": "already_issued", "references": [...] }` when a valid certificate exists, so a repeated request never issues twice.

### GET /api/admin/certificates

Status: draft
Auth: coordinator, admin
Request: optional query `q` (`CERT-`, `STU-`, `ENR-` or name), `status` (`valid|revoked`), `course` (course code), `from` and `to` (`YYYY-MM-DD`, inclusive, compared with `issuedAt` in Asia/Phnom_Penh), `page`, `pageSize` (default 20, max 100). Unknown or malformed values are ignored; `page` is clamped.
Response: `200 { "certificates": AdminCertificate[], "total", "page", "pageSize", "statusCounts": { "valid": n, "revoked": n } }`, newest `issuedAt` first. `statusCounts` applies every filter except `status`.

### POST /api/admin/certificates/:number/revoke

Status: draft
Auth: admin
Request: `{ reason }`, at most 500 characters.
Response: `200 { "certificate": AdminCertificate }` with `status: "revoked"`. Verification shows Revoked at once. Revoking is final; the enrollment becomes a candidate again, and a re-issue gets a new number and token. Written to AuditLog.
Errors: `400 { "errors": { "reason": "reasonRequired"|"reasonTooLong" } }`; `404 { "code": "certificate_not_found" }`; `409 { "code": "invalid_status" }` if already revoked.

### GET /api/me/certificates

Status: draft
Auth: student
Request: optional query `page`, `pageSize` (default 20, max 100).
Response: `200 { "certificates": [{ number, status, courseCode, courseTitle, startsAt, endsAt, issuedAt, revokedAt: string|null, verificationUrl }], "total", "page", "pageSize" }`, own batch certificates only, newest first (online ones: `GET /api/me/learning/certificates`). `verificationUrl` is the full `/verify/<token>` link. The revoke reason is not included.
Errors: `401 { "code": "unauthorized" }`; `403 { "code": "forbidden" }` for staff accounts.

### GET /api/certificates/:number/pdf

Status: draft
Auth: student (own certificates only), coordinator, admin
Response: `200` with `Content-Type: application/pdf`, `Content-Disposition: attachment` and `Cache-Control: private, no-store`. Read from private storage; there is no public file URL. Shows the student name, course title and code, dates, issue date, signature and QR code.
For `kind: "online"` (P3.4-08, proposed): A4 landscape with the category band, "Certificate of completion, online course", student name, lessons and quizzes, course title and code, trainer, finish date, issue date, number, signature and QR code. No venue and no class dates. All from the snapshot, in Cambodia time. The layout is the one on `/learn/certificates`.
Errors: `401 { "code": "unauthorized" }`; `403 { "code": "forbidden" }` for trainer and finance; `404 { "code": "certificate_not_found" }` (unknown, or another student's); `409 { "code": "certificate_revoked" }`.

### GET /api/verify/:token

Status: draft
Auth: public
Response: `200 { "certificate": { status: "valid"|"revoked", studentName, courseTitle, courseCode, startsAt, endsAt, issuedAt, revokedAt: string|null } }` (proposed, D28). `startsAt` and `endsAt` are left out for an online course. `Cache-Control: no-store`, so a revocation shows at once. A successful lookup is counted for reports, without storing who looked.
Errors: `404 { "code": "certificate_not_found" }`, the same answer for unknown and malformed; `429` rate limited.

### GET /api/verify/number/:number

Status: draft
Auth: public
Request: path `number`; case and surrounding spaces are ignored.
Response: `200 { "certificate": { status: "valid"|"revoked", courseTitle, issuedAt } }` (proposed, D28). No name, course code or token, because numbers are sequential and can be guessed. `Cache-Control: no-store`; counted as above.
Errors: `404 { "code": "certificate_not_found" }`, the same answer for unknown and malformed; `429` rate limited, stricter than by token.

---

## Phase 2 attendance and certificate reports endpoints (P2.5-03, P2.5-14 draft)

> Status: endpoints below are **draft**. Frontend proposal from P2.0-06; backend to review, complete and mark `agreed`/`ready`. Enrollments by batch and status are already in `GET /api/admin/reports` (`byCourse`, one code is one batch). CSV export runs in the browser.

Both endpoints: optional query `from` and `to` (`YYYY-MM-DD`, inclusive, compared in Asia/Phnom_Penh) and `category`; unknown or malformed values are ignored. Errors: `401 { "code": "unauthorized" }`; `403 { "code": "forbidden" }` for roles not listed.

### GET /api/admin/reports/attendance

Status: draft
Auth: coordinator, admin
Response: `200 { "summary": { sessions, attendanceRate: number|null, present, late, absent, excused, unmarked }, "byBatch": [{ batchId, courseCode, courseTitle, category, status: BatchStatus, sessions, participants, attendanceRate: number|null, unmarked }] }`.
Notes: covers sessions that ended in the period, for confirmed enrollments; cancelled batches are excluded. A rate is all attended marks / (participants * sessions) * 100, 1 decimal.

### GET /api/admin/reports/certificates

Status: draft
Auth: coordinator, admin
Request: also `groupBy` (`month|day`, default `month`).
Response: `200 { "summary": { issued, revoked, lookupsByToken, lookupsByNumber, completedBatchEnrollments, eligibleEnrollments }, "byPeriod": [{ period, issued, revoked }], "byCourse": [{ courseCode, courseTitle, category, issued, revoked }] }`.
Notes: `issued` counts by `issuedAt` and `revoked` by `revokedAt`, so a certificate can count in both. Lookups follow the dates but not `category`. `period` as in `GET /api/admin/reports`.
`completedBatchEnrollments` (D63) counts the confirmed enrollments of completed batches with a certificate whose `endsAt` falls in the period; `eligibleEnrollments` counts those of them that meet the completion rules of their batch. A person in two batches counts twice. Missing attendance or a missing result counts as not eligible. Online courses are in neither. A certificate that was revoked later changes neither.

---

## Phase 2 money, membership, promotion and system endpoints: shared rules (P2.0-06, P2.0-08 draft)

> Status: all endpoints in the Phase 2 money sections are **draft**. Frontend proposal; backend to review, complete and mark `agreed`/`ready`. "(proposed, Dxx)" marks a default that the business has not agreed yet (`docs/decisions/2026-12-22-phase-2-open-decisions.md`).

- Money is integer US cents in fields ending in `Cents` (proposed, D24). `currency` is always `"USD"`.
- The client never sends a price, discount, total, membership status or eligibility result. The API works them out from its own data and the session.
- "Session" roles are `student`, `trainer`, `coordinator`, `finance`, `admin`. On screen, `coordinator` is Trainer Management, `finance` is Accountant and `admin` is Administrator (D57). A subscriber is a `student` with an active membership, not a role.
- Protected endpoints: `401 { "code": "unauthorized" }` signed out; `403 { "code": "forbidden" }` for a role not listed under Auth. These two are not repeated below. A record that belongs to someone else returns the same `404` as an unknown one.
- Paged lists take `page` (default 1) and `pageSize` (default 20, at most 100) and return `total`, `page`, `pageSize`. `page` is clamped; unknown or malformed filters are ignored. `from` and `to` are `YYYY-MM-DD`, inclusive, in Asia/Phnom_Penh.
- A `reason` or `note` is trimmed, 1 to 500 characters: `400 { "errors": { "reason": "reasonRequired" | "reasonTooLong" } }` (or `noteRequired`, `noteTooLong`).
- Every state change below is written to the audit log with who, when, old and new values, and the reason if there is one. Changes made by a job or by Bakong have a `null` actor.
- Payments, promotions and group registrations refer to a batch by `courseCode` (the same value as `AdminBatch.code`); the batch endpoints use its `id`.

### What each change does

| Change | Payment | Enrollment `status` / `paymentStatus` | Seat |
|---|---|---|---|
| Enroll in a paid course | none yet | `pending` / `pending` | held until `holdUntil` |
| Choose KHQR | `pending` | no change | no change: the hold set at enrollment or group registration (30 minutes) goes on (proposed, D31) |
| Choose bank transfer | `pending` | no change | the hold becomes 48 hours from the enrollment or group registration (proposed, D31) |
| Submit a transfer reference | `pending_verification` | `pending` / `pending_verification` | held until Finance decides |
| Bakong confirms the exact amount | `paid` | `confirmed` / `paid` | taken |
| Amount or currency differs, or money arrives after the hold ended | `under_review` | `pending` / `under_review`; after the hold ended it stays `cancelled` | a live hold stays until Finance decides; a released seat is not taken back |
| Money arrives on an earlier attempt when another payment for the same order is already `paid` | the extra payment becomes `under_review` | no change | no change |
| Finance approves | `paid` | `confirmed` / `paid` | taken |
| Finance rejects | `failed` | `cancelled` / `failed` | released |
| One QR code expires, hold still live | `expired` | no change; the student can start another payment | still held |
| Hold ends unpaid | `expired` | `cancelled` / `expired`; student is emailed | released |
| Staff cancel an enrollment or a batch | a `pending` payment becomes `expired`; `pending_verification` and `under_review` become or stay `under_review` so Finance can return the money; a `paid` one stays `paid` until Finance refunds it | `cancelled` / same as the payment | released |
| Refund | `refunded` or `partially_refunded` | `cancelled` / same as the payment | released |

Choosing or changing a method never shortens a hold. A QR code expires at `payBy` at the latest.

Confirmed plus held seats (`heldSeats` in the batch section) never exceed capacity; the check runs in one database transaction. Before it releases a hold, the job asks Bakong one last time. A group payment does the same to every enrollment in the group. A Buy 1 Get 1 free enrollment always follows its paid enrollment (proposed, D18).

### Shared types

`PaymentStatus`: `"pending"|"pending_verification"|"paid"|"failed"|"expired"|"under_review"|"refunded"|"partially_refunded"`.

`EnrollmentPaymentStatus`: `"not_required"|"grandfathered"|"pending"|"pending_verification"|"under_review"|"paid"|"failed"|"expired"|"partially_refunded"|"refunded"`. `not_required` is a free course; `grandfathered` is a Phase 1 enrollment in a paid course, with nothing due (proposed, D36).

`Quote`: `{ kind: "enrollment"|"group"|"membership"|"online_course"|"learning_pass", currency: "USD", lines: QuoteLine[], subtotalCents, discountCents, totalCents, isMember, discounts: QuoteDiscount[], freeCourses: [{ code, title, startsAt, priceCents }] }`. `freeCourses` lists what the student may pick when Buy 1 Get 1 is available, otherwise `[]`.

`QuoteLine`: `{ courseCode: string|null, title, quantity, unitPriceCents, discountCents, totalCents }`. `courseCode` is null for a membership and a learning pass. A free course is a line with `totalCents: 0`.

`QuoteDiscount`: `{ source: "member"|"early_bird"|"fifty_off"|"buy_one_get_one"|"group"|"code", promotionId: string|null, name, percentOff: number|null, amountCents, applied: boolean, reason: null|"lower_than_applied"|"not_member"|"course_not_eligible"|"too_few_attendees"|"free_course_not_chosen"|"free_course_not_eligible"|"limit_reached"|"outside_period" }`. `code` is only on the order of a single online course (D59), with the code itself in `promotionId` and `name`. One item for the member benefit and one for each running promotion that covers the course. `reason` says why a discount was not used and is null when `applied`. Only the highest eligible discount applies unless stacking is on (proposed, D17); the 10% member benefit is one of the candidates.

---

## Phase 2 checkout and payment endpoints (P2.3-02, P2.3-04 to P2.3-08, P2.4-08 draft)

> Status: **draft**. A paid course enrollment, a group of 2 to 19, a membership, an online course or a learning pass has one pay link: `/checkout/<payToken>`. Students and guests use the same link, so there is one checkout. `payToken` has at least 128 random bits, is not derived from any reference, and never appears in logs. Whoever holds the link can pay and see the order, nothing else. Bakong KHQR confirms by itself (D54). Bank transfer is a fallback that is still open (proposed, D22, D54); cards are not in this draft.

`CheckoutOrder`: `{ type: "enrollment"|"group"|"membership"|"online_course"|"learning_pass", reference, title, courseCode: string|null, startsAt: string|null, quote: Quote, paymentStatus: EnrollmentPaymentStatus, payBy: string|null, methods: ("khqr"|"bank_transfer")[], payment: CheckoutPayment|null }`. `reference` is the `ENR-` reference, the group or membership `id`, or the `ONL-` or `PASS-` reference of an online order. `quote` is the stored price: later price or promotion changes never alter it. `payBy` is the end of the seat hold, or the last day to pay when there is no seat; null once paid or closed. `methods` is empty when nothing can be paid. No email or phone is returned.

`CheckoutPayment` (the latest attempt): `{ id: "PAY-YYYY-NNNNNN", method: "khqr"|"bank_transfer", status: PaymentStatus, amountCents, currency, createdAt, khqr: { qrImage, merchantName, deeplink: string|null, expiresAt }|null, bankAccount: { bankName, accountName, accountNumber }|null }`. `qrImage` is a PNG data URL. `deeplink` opens a banking app on the same phone, if Bakong provides one. The student writes the `PAY-` ID in the transfer note.

### POST /api/pricing/quote

Status: draft
Auth: public, or optional student session
Request: `{ kind: "enrollment", courseCode, freeCourseCode? }` or `{ kind: "group", courseCode, attendeeCount }`. Attendees 2 to 19; from 20 the price is by quote (proposed, D21).
Response: `200 { "quote": Quote }`. A preview that holds nothing. The member benefit needs a signed-in student with an active membership; a guest never gets it, whatever email they type.
Errors: `400 { "errors": { field: key } }` with keys `courseRequired`, `attendeeCountInvalid`; `403 { "code": "forbidden" }` for a staff session; `404 { "code": "course_not_found" }`; `409 { "code": "quote_required" }` from 20 attendees; `429` rate limited.

### GET /api/pay/:payToken

Status: draft
Auth: public (pay link token)
Response: `200 { "order": CheckoutOrder }`, `Cache-Control: no-store`. The status page polls this. While a KHQR payment is `pending` the API may check it with Bakong during the call, at most once every few seconds per payment, so polling never replaces the server check.
Errors: `404 { "code": "pay_link_not_found" }` (unknown or malformed, same answer); `429` rate limited.

### POST /api/payments

Status: draft
Auth: public (pay link token)
Request: `{ payToken, method: "khqr"|"bank_transfer" }`
Response: `201 { "order": CheckoutOrder }` with a new `payment`. The amount comes from the stored quote. `200` with the current payment if one with the same method is still `pending`, so a double click makes no second payment. Also used to retry after a failed or expired attempt while `payBy` has not passed; each attempt has its own `PAY-` ID. Changing method expires the earlier attempt; if that one is paid later it goes to `under_review`.
Errors: `400 { "errors": { "method": "methodInvalid" } }`; `404 { "code": "pay_link_not_found" }`; `409 { "code": "already_paid" }`; `409 { "code": "payment_in_review" }` while `pending_verification` or `under_review`; `409 { "code": "hold_expired" }` after `payBy` (enroll again); `429`; `502 { "code": "provider_unavailable" }`, nothing is changed.

### POST /api/payments/transfer

Status: draft (proposed, D22)
Auth: public (pay link token)
Request: `{ payToken, transferReference, proofKey? }`. `transferReference` is 1 to 60 characters; `proofKey` comes from the upload endpoint.
Response: `200 { "order": CheckoutOrder }` with payment status `pending_verification`. This never marks a payment paid; only Finance does. The reference only queues the payment for Finance, who can reject it at any time, which releases the seat.
Errors: `400 { "errors": { field: key } }` with keys `transferReferenceRequired`, `transferReferenceTooLong`, `proofInvalid` (unknown, not uploaded or from another pay link); `404 { "code": "pay_link_not_found" }`; `409 { "code": "invalid_status" }` unless the current payment is a `pending` bank transfer; `409 { "code": "hold_expired" }`; `429` by IP address and by pay link.

### POST /api/uploads/payment-proof

Status: draft (proposed, D22)
Auth: public (pay link token)
Request: `{ payToken, contentType: "image/jpeg"|"image/png"|"image/webp"|"application/pdf", size }` (bytes, at most 5 MB)
Response: `200 { "uploadUrl", "proofKey" }`. The browser `PUT`s the file to `uploadUrl`, as with trainer photos, but into private storage. Only Finance and Admin can open it. The signature enforces content type and size and expires quickly. `proofKey` is random and works only with the same `payToken`.
Errors: `400 { "code": "proof_invalid" }`; `404 { "code": "pay_link_not_found" }`; `409 { "code": "invalid_status" }`; `429`.

### POST /api/payments/callback/bakong

Status: draft (whether Bakong sends callbacks, and how it signs them, is checked in P2.0-05)
Auth: provider signature; no session
Request: the provider's raw body
Response: `200` empty body, also for a replay or an unknown reference. The raw body is kept as a payment event. The API then confirms the payment through Bakong's status check before it marks anything `paid`; the callback alone never does. Each provider reference is handled once.
Errors: `401 { "code": "invalid_signature" }`; nothing changes.
Notes: if Bakong has no callback, this endpoint is dropped. A backend job and the check in `GET /api/pay/:payToken` confirm the payment instead, and the frontend does not change.

---

## Phase 2 payment history and document endpoints (P2.3-09, P2.3-10 draft)

> Status: **draft**. The invoice (`INV-YYYY-NNNNNN`) and receipt (`RCP-YYYY-NNNNNN`) are issued when a payment becomes `paid` and are emailed to the payer (numbering proposed, D23). A refund issues a credit note. Numbers never change. Guests get their PDFs by email.

`PaymentDocument`: `{ id, kind: "invoice"|"receipt"|"credit_note", number, issuedAt, amountCents }`. The credit note number format is not decided (D23).

`MyPayment`: `{ id: "PAY-YYYY-NNNNNN", type: "enrollment"|"group"|"membership"|"online_course"|"learning_pass", reference, title, method, status: PaymentStatus, amountCents, refundedCents, currency, createdAt, paidAt: string|null, payToken: string|null, documents: PaymentDocument[] }`. `payToken` is set only while the order can still be paid.

### GET /api/me/payments

Status: draft
Auth: student
Request: optional `type` (`enrollment|group|membership`), `page`, `pageSize`. The My membership page uses `type=membership`.
Response: `200 { "payments": MyPayment[], "total", "page", "pageSize" }`, newest first. Includes payments of linked guest enrollments that the student made for themselves. A group payment is listed only for the organizer, never for an attendee.

### GET /api/payments/:id/documents/:documentId

Status: draft
Auth: student (payments where they are the payer; a group attendee is not the payer), finance, admin
Response: `200 application/pdf` as an attachment named after the document number, `Cache-Control: private, no-store`.
Errors: `404 { "code": "document_not_found" }` (also for another student's payment); `409 { "code": "document_not_ready" }` while the PDF is being made.

---

## Phase 2 Finance endpoints (P2.3-08, P2.3-11 to P2.3-14 draft)

> Status: **draft**. Finance reads and acts; Admin only reads (D29). Coordinators and Trainers have no access.

`AdminPayment`: `{ id: "PAY-YYYY-NNNNNN", type: "enrollment"|"group"|"membership"|"online_course"|"learning_pass", reference, title, courseCode: string|null, status: PaymentStatus, method, amountCents, refundedCents, currency, payerName, payerEmail, studentId: string|null, refundDue: boolean, createdAt, paidAt: string|null }`. `refundDue` is true when the payment is `paid` or `partially_refunded`, at least one of its enrollments is cancelled and `policyRefundCents` is above 0.

`AdminPaymentDetail`: `AdminPayment` plus `{ quote: Quote, enrollments: [{ reference, name, status }], providerReference: string|null, transferReference: string|null, proofUrl: string|null, received: { amount: string, currency }|null, refundableCents, policyRefundCents, providerRefundAvailable: boolean, documents: PaymentDocument[], refunds: Refund[], events: PaymentEvent[] }`. `received` is what the provider reported, for display. `proofUrl` is a signed link that expires in a few minutes. `refundableCents` is the most that can still be refunded; `policyRefundCents` is what the refund policy gives today (proposed, D16).

`Refund`: `{ id, amountCents, reason, method: "provider"|"manual", manualReference: string|null, createdAt, createdBy: { id, name } }`.

`PaymentEvent`: `{ id, at, type: "created"|"callback"|"status_check"|"transfer_submitted"|"paid"|"failed"|"expired"|"under_review"|"approved"|"rejected"|"refunded", actor: { id, name }|null, note: string|null }`, oldest first. Events are never edited or deleted; raw provider data stays on the server.

### GET /api/admin/payments

Status: draft
Auth: finance, admin
Request: optional `status` (repeatable), `method` (`khqr|bank_transfer`), `type`, `course` (course code), `from`, `to` (on `createdAt`), `q` (`PAY-`, `INV-` or `RCP-` number, enrollment reference, payer name or email), `refundDue` (`true`), `sort` (`newest|oldest`, default `newest`), `page`, `pageSize`.
Response: `200 { "payments": AdminPayment[], "total", "page", "pageSize", "statusCounts": { "<PaymentStatus>": n } }`. `statusCounts` follows every filter except `status`. The verification queue is `status=pending_verification&status=under_review&sort=oldest`.

### GET /api/admin/payments/:id

Status: draft
Auth: finance, admin
Response: `200 { "payment": AdminPaymentDetail }`.
Errors: `404 { "code": "payment_not_found" }`.

### POST /api/admin/payments/:id/verify

Status: draft
Auth: finance
Request: `{ decision: "approve" }` or `{ decision: "reject", reason, returnReference? }`. `returnReference` is the bank reference of money already sent back by hand.
Response: `200 { "payment": AdminPaymentDetail }`. Approve marks the payment `paid`, confirms the enrollments or membership and issues the invoice and receipt. Reject marks it `failed`, cancels the enrollments, releases the seats and emails the reason to the payer. If another payment for the same order is already `paid`, reject changes only this payment: enrollments, seats and membership stay as they are, and `returnReference` is still required.
Errors: `400` for `reason`; `400 { "errors": { "returnReference": "returnReferenceRequired" } }` when rejecting an `under_review` payment for which money was received; `404 { "code": "payment_not_found" }`; `409 { "code": "invalid_status" }` unless `pending_verification` or `under_review`; `409 { "code": "course_full" }` when the hold has ended and no seat is free; `409 { "code": "already_paid" }` when approving an extra payment for an order that is already paid; `409 { "code": "batch_cancelled" }` when approving a payment for a cancelled batch (reject it with `returnReference`).

### POST /api/admin/payments/:id/refunds

Status: draft
Auth: finance
Request: header `Idempotency-Key` (UUID); body `{ amountCents, reason, method: "provider"|"manual", manualReference?, cancelReferences?: string[] }`. `amountCents` is Finance's decision, not a price; the API checks it. `cancelReferences` is needed only for a partial refund of a group: the `ENR-` references to cancel.
Response: `201 { "payment": AdminPaymentDetail }`. A full refund cancels every enrollment on the payment, a partial one the single enrollment or `cancelReferences`. Seats are released, a credit note is issued and the payer is emailed. A refund of a membership payment ends the membership now. Repeating the same key returns the first result and refunds nothing more. An amount other than `policyRefundCents` is allowed; the reason explains it (proposed, D16).
Errors: `400 { "errors": { field: key } }` with keys `amountInvalid`, `amountTooHigh`, `reasonRequired`, `reasonTooLong`, `methodInvalid`, `manualReferenceRequired`, `cancelReferencesInvalid`; `400 { "code": "idempotency_key_required" }`; `404 { "code": "payment_not_found" }`; `409 { "code": "invalid_status" }` unless `paid` or `partially_refunded`; `409 { "code": "provider_refund_unavailable" }`; `502 { "code": "provider_unavailable" }`, nothing is changed.

### GET /api/admin/reconciliations

Status: draft
Auth: finance, admin
Request: `page`, `pageSize`.
Response: `200 { "reconciliations": Reconciliation[], "total", "page", "pageSize" }`, newest first. `Reconciliation`: `{ id, from, to, fileName, uploadedAt, uploadedBy: { id, name }, matchedCount, mismatchCount, openCount, providerTotalCents, ourTotalCents }`. `openCount` is the mismatches not yet resolved.

### POST /api/admin/reconciliations

Status: draft
Auth: finance
Request: `multipart/form-data` with `file` (the provider's settlement report, CSV, at most 5 MB), `from`, `to`.
Response: `201 { "reconciliation": Reconciliation, "mismatches": Mismatch[] }`. Compares every payment and refund in the period by provider reference and changes none of them. `Mismatch`: `{ id, kind: "missing_at_provider"|"missing_here"|"amount_differs", paymentId: string|null, providerReference: string|null, ourAmountCents: number|null, providerAmountCents: number|null, occurredAt, note: string|null, resolvedAt: string|null, resolvedBy: { id, name }|null }`.
Errors: `400 { "errors": { field: key } }` with keys `fileRequired`, `fileTooLarge`, `periodInvalid`; `400 { "code": "csv_invalid", "row": n }`, nothing is stored.

### GET /api/admin/reconciliations/:id

Status: draft
Auth: finance, admin
Response: `200 { "reconciliation": Reconciliation, "mismatches": Mismatch[] }`, open mismatches first.
Errors: `404 { "code": "reconciliation_not_found" }`.

### POST /api/admin/reconciliations/:id/mismatches/:mismatchId/resolve

Status: draft
Auth: finance
Request: `{ note }`
Response: `200 { "mismatch": Mismatch }`. Records the note only; a refund or approval is done on the payment.
Errors: `400` for `note`; `404 { "code": "mismatch_not_found" }`; `409 { "code": "already_resolved" }`.

### GET /api/admin/reports/finance

Status: draft
Auth: finance, admin
Request: optional `from`, `to`, `category`, `course`, `method`, `type`, `groupBy` (`month|day`, default `month`).
Response: `200 { "summary": { grossCents, refundedCents, netCents, paidCount, refundCount, pendingCents, pendingCount, discountCents }, "byPeriod": [{ period, grossCents, refundedCents, netCents }], "byCourse": [{ courseCode, courseTitle, category, paidCount, grossCents, refundedCents, netCents }], "byMethod": [{ method, paidCount, grossCents, refundedCents, netCents }], "byType": [{ type, paidCount, grossCents, refundedCents, netCents }], "byDiscount": [{ source, promotionId: string|null, name, usedCount, discountCents }] }`.
Notes: covers P2.3-14 and the revenue and discount parts of P2.5-14. Gross counts `paidAt`, refunds count the refund date, both in Cambodia time; `net = gross - refunded`. `pendingCents` is `pending`, `pending_verification` and `under_review` now, ignoring the dates. Discounts count paid orders only. CSV export runs in the browser.

---

## Phase 2 membership endpoints (P2.2 and the subscription part of P2.5-14 draft)

> Status: **draft**. States: `pending_payment`, `active`, `grace`, `cancelled` (benefits until the period ends), `expired`. Renewal is manual with a pay link (proposed, D55); 3 days of grace, no refund of the current period on cancel (proposed, D15). The API decides who is a member; the frontend shows `benefitActive`. `payBy` for a join is 48 hours after it is started; for a renewal it is `graceUntil`, or `currentPeriodEnd` for a `cancelled` member (proposed, D55). Money that arrives later goes to `under_review`. Cancelling closes an open renewal order, and `payToken` becomes null.

`Membership`: `{ id, status: "pending_payment"|"active"|"grace"|"cancelled"|"expired", benefitActive: boolean, priceCents, startedAt: string|null, currentPeriodEnd: string|null, graceUntil: string|null, cancelledAt: string|null, renewalPriceCents: number|null, canRenew: boolean, canCancel: boolean, payToken: string|null }`. `payToken` is set while a join or renewal payment is open. `benefitActive` is true for `active`, `grace` and `cancelled` before `currentPeriodEnd`.

### GET /api/membership/plan

Status: draft
Auth: public
Response: `200 { "plan": { name, priceCents, currency, interval: "month", discountPercent: 10 }|null }`. `null` until a price is set (D55): the page shows "coming soon".

### GET /api/me/membership

Status: draft
Auth: student
Response: `200 { "membership": Membership|null }`, the latest one, or null if the student never joined.

### POST /api/me/membership

Status: draft
Auth: student
Request: `{}`
Response: `201 { "membership": Membership }` with status `pending_payment` and a `payToken`; becomes `active` for one month when the payment is verified, `expired` if it is never paid. `200` with the current one if a join is already waiting for payment. No seat is involved.
Errors: `409 { "code": "already_member" }` for `active`, `grace` or `cancelled` (renew instead); `409 { "code": "plan_unavailable" }`.

### POST /api/me/membership/renew

Status: draft
Auth: student
Request: `{}`
Response: `200 { "membership": Membership }` with a `payToken`. When paid, the period grows by one month from the old `currentPeriodEnd`, also from `grace` or `cancelled`, and the status is `active`. Calling it again returns the same open order.
Errors: `409 { "code": "invalid_status" }` unless `canRenew`; `409 { "code": "plan_unavailable" }`.

### POST /api/me/membership/cancel

Status: draft
Auth: student
Request: `{}`
Response: `200 { "membership": Membership }` with status `cancelled`. Benefits stay until `currentPeriodEnd`, then `expired`; no refund (proposed, D15).
Errors: `409 { "code": "invalid_status" }` unless `canCancel`.

### GET /api/admin/memberships

Status: draft
Auth: admin
Request: optional `status` (repeatable), `q` (name, email or `STU-`), `page`, `pageSize`.
Response: `200 { "memberships": AdminMembership[], "total", "page", "pageSize", "statusCounts": { "<status>": n } }`, newest first. `AdminMembership`: `{ id, studentId: string|null, name, email, status, benefitActive, priceCents, startedAt, currentPeriodEnd, graceUntil, cancelledAt }`. `studentId` is null for a member who has not enrolled yet (D5).

### POST /api/admin/memberships/:id/extend

Status: draft
Auth: admin
Request: `{ until: "YYYY-MM-DD", reason }`
Response: `200 { "membership": AdminMembership }` with the new `currentPeriodEnd` and status `active`. No payment is made.
Errors: `400 { "errors": { "until": "untilInvalid" } }` unless later than the current end and today; `400` for `reason`; `404 { "code": "membership_not_found" }`; `409 { "code": "invalid_status" }` for `pending_payment`.

### POST /api/admin/memberships/:id/cancel

Status: draft
Auth: admin
Request: `{ reason }`
Response: `200 { "membership": AdminMembership }` with status `cancelled`; benefits stay until the period ends, as when the student cancels.
Errors: `400` for `reason`; `404 { "code": "membership_not_found" }`; `409 { "code": "invalid_status" }` unless `active` or `grace`.

### GET /api/admin/membership-plan

Status: draft
Auth: admin
Response: `200 { "plan": { name, interval: "month", prices: [{ priceCents, effectiveFrom, createdBy: { id, name } }] } }`, newest `effectiveFrom` first, including scheduled prices.

### POST /api/admin/membership-plan/prices

Status: draft
Auth: admin
Request: `{ priceCents, effectiveFrom: "YYYY-MM-DD" }`. This is an Admin setting a price, not a customer sending one.
Response: `201` with the same body as `GET /api/admin/membership-plan`. A price for the same date replaces the scheduled one. Paid periods and open orders never change; a renewal uses the price of the day it is started.
Errors: `400 { "errors": { field: key } }` with keys `priceInvalid`, `effectiveFromInvalid` (malformed or before today).

### GET /api/admin/learning-pass-plan (D60)

Status: draft
Auth: admin (`online.sale`)
Response: the shape of `GET /api/admin/membership-plan`, for the learning pass.

### POST /api/admin/learning-pass-plan/prices (D60)

Status: draft
Auth: admin (`online.sale`)
Request, response and errors: as `POST /api/admin/membership-plan/prices`. Audited as `pass_price.set` with `objectType: "pass_price"` and the date as `objectId`. The price of today is `passOffer.priceCents`, and `renewalPriceCents` for a renewal (proposed); before the first price starts both are null and `POST /api/me/learning-pass/order` answers `409 pass_unavailable`. Unlike for the membership, an open pass order without a payment that is running, being checked or paid is replaced at the price of today when the student orders again; a pay link that is already open keeps its price until `payBy`. "Today" is the day in Asia/Phnom_Penh.

### GET /api/admin/reports/memberships

Status: draft
Auth: admin
Request: optional `from`, `to`, `groupBy` (`month|day`, default `month`).
Response: `200 { "summary": { active, new, renewed, cancelled, expired, expiringIn30Days }, "byPeriod": [{ period, new, renewed, cancelled, expired }] }`. `active` (every member with `benefitActive`) and `expiringIn30Days` are as of now; the rest follow the dates.

---

## Phase 2 promotion endpoints (P2.4-02 to P2.4-07 draft)

> Status: **draft**. Admin only (D29). Four types; the server rules decide which one applies.

`Promotion`: `{ id, type: "early_bird"|"fifty_off"|"buy_one_get_one"|"group", name, percentOff: number|null, tiers: [{ minAttendees, maxAttendees, percentOff }]|null, startsAt, endsAt, courseCodes: string[], categories: ("AI"|"LAW"|"TAX"|"HR"|"IT"|"BUS")[], freeCourseCodes: string[], maxUses: number|null, enabled, state: "scheduled"|"running"|"ended"|"disabled", usedCount, createdAt, updatedAt }`. A course is eligible if its code or its category is listed. That includes online courses for `early_bird` and `fifty_off` only (P3.2-06): an online code in `courseCodes` of another type, or in `freeCourseCodes`, gives `coursesInvalid`.

- `early_bird`: `percentOff` 1 to 99, default 20; `endsAt` is the early bird deadline and is compared with the time of enrollment (proposed, D20).
- `fifty_off`: `percentOff` is always 50 (proposed, D19).
- `buy_one_get_one`: `freeCourseCodes` can be picked by the student and must not be worth more than the paid course (proposed, D18); `percentOff` null.
- `group`: `tiers`, default 2 to 4: 5%, 5 to 9: 10%, 10 to 19: 15% (proposed, D21); `percentOff` null.

`PromotionInput`: every `Promotion` field except `id`, `state`, `usedCount`, `createdAt`, `updatedAt`. Validation errors: `400 { "errors": { field: key } }` with keys `typeInvalid`, `nameRequired`, `nameTooLong`, `percentInvalid`, `tiersInvalid`, `startsAtInvalid`, `endsAtInvalid`, `endsBeforeStart`, `coursesRequired`, `coursesInvalid`, `freeCoursesRequired`, `maxUsesInvalid`.

### GET /api/admin/promotions

Status: draft
Auth: admin
Response: `200 { "promotions": Promotion[] }`, newest first, deleted ones excluded. Filters run in the browser.

### GET /api/admin/promotions/:id

Status: draft
Auth: admin
Response: `200 { "promotion": Promotion }`.
Errors: `404 { "code": "promotion_not_found" }`.

### POST /api/admin/promotions

Status: draft
Auth: admin
Request: `PromotionInput`
Response: `201 { "promotion": Promotion }`.

### PATCH /api/admin/promotions/:id

Status: draft
Auth: admin
Request: `PromotionInput` (full replacement; `type` cannot change)
Response: `200 { "promotion": Promotion }`. Affects new enrollments only; stored quotes and invoices keep their price.
Errors: `404 { "code": "promotion_not_found" }`; `409 { "code": "type_locked" }`.

### DELETE /api/admin/promotions/:id

Status: draft
Auth: admin
Response: `200` empty body. Soft delete: it stops applying, and past orders and reports keep it.
Errors: `404 { "code": "promotion_not_found" }`.

### POST /api/admin/promotions/simulate

Status: draft
Auth: admin
Request: `{ courseCode, attendeeCount, freeCourseCode?, asMember: boolean, at }`. `at` is the enrollment time to test. `attendeeCount` 1 is a single student.
Response: `200 { "quote": Quote }` from the same pricing function as checkout. Lists every enabled promotion for the course, so `reason` can be `outside_period`. Nothing is stored.
Errors: `400 { "errors": { field: key } }` with keys `courseRequired`, `attendeeCountInvalid`, `atInvalid`; `404 { "code": "course_not_found" }`; `409 { "code": "quote_required" }` from 20 attendees.

---

## Phase 2 group registration endpoints (P2.4-06 draft)

> Status: **draft**. One organizer registers and pays for everyone. Groups of 2 to 19 pay straight away, without approval (D21, `docs/decisions/2026-12-23-D21-groups-pay-straight-away.md`); 20 or more attendees become a quote request without a price (proposed, D21). Only Admins see these lists (D29).

`Attendee`: `{ name, email, phone, organization, position }`, same rules as `POST /api/enrollments`.

`AdminGroupRegistration`: `{ id, status: "quote_requested"|"awaiting_payment"|"paid"|"rejected"|"expired", courseCode, courseTitle, startsAt, organizer: { name, email, phone, organization }, attendeeCount, totalCents: number|null, createdAt, decidedAt: string|null, decidedBy: { id, name }|null, reason: string|null }`.

### POST /api/group-registrations

Status: draft
Auth: public, or optional student session
Request: `{ courseCode, organizer: { name, email, phone, organization }, attendees: Attendee[], attendeeCount, locale }`. `attendees` must have `attendeeCount` items, except from 20, where it may be empty.
Response: `201 { "id", "status": "awaiting_payment"|"paid"|"quote_requested", "quote": Quote|null, "holdUntil": string|null, "payToken": string|null }`.
- 2 to 19 people: in one transaction the API checks the batch, the attendees and the free seats, stores the price, creates one `pending` enrollment per attendee and holds all the seats until `holdUntil`, as for one student. The organizer is emailed the pay link; attendees never get it. Payment confirms every seat; an unpaid hold cancels them all and sets `expired`.
- A total of 0: no payment, hold or pay link. The enrollments are created as `confirmed` with `paymentStatus: "not_required"`, and the group status is `paid`.
- 20 or more: `quote_requested`, with `quote`, `holdUntil` and `payToken` null. No seat is held and no enrollment exists.
Errors: `400 { "errors": { field: key } }` with the enrollment keys (fields such as `attendees.3.email`) plus `attendeeCountInvalid`, `attendeeEmailDuplicate`; `403 { "code": "forbidden" }` for a staff session; `404 { "code": "course_not_found" }`; `409 { "code": "course_full", "seatsLeft": n }` when fewer seats are free than attendees; `409 { "code": "already_enrolled", "emails": string[] }` with the submitted emails that already have a `pending` or `confirmed` enrollment in this batch; `409 { "code": "registration_closed" }`; `429` rate limited, by IP address and by organizer email, because one request can hold 19 seats.

### GET /api/admin/group-registrations

Status: draft
Auth: admin
Request: optional `status` (repeatable), `course`, `page`, `pageSize`.
Response: `200 { "groupRegistrations": AdminGroupRegistration[], "total", "page", "pageSize", "statusCounts": { "<status>": n } }`, newest first.

### GET /api/admin/group-registrations/:id

Status: draft
Auth: admin
Response: `200 { "groupRegistration": AdminGroupRegistration, "attendees": [{ ...Attendee, "reference": "ENR-YYYY-NNNNNN"|null, "alreadyEnrolled": boolean }], "quote": Quote|null, "seatsLeft", "paymentId": string|null }`.
Errors: `404 { "code": "group_not_found" }`.

### POST /api/admin/group-registrations/:id/reject

Status: draft
Auth: admin
Request: `{ reason }`
Response: `200 { "groupRegistration": AdminGroupRegistration }` with status `rejected`; the organizer is emailed. Only a quote request can be rejected.
Errors: `400` for `reason`; `404 { "code": "group_not_found" }`; `409 { "code": "invalid_status" }` unless `quote_requested`.

---

## Phase 2 system endpoints (P2.5-15, P2.5-16 draft)

> Status: **draft**. Admin only (D57).

### GET /api/admin/settings

Status: draft
Auth: admin
Response: `200 { "settings": Settings, "updatedAt": string|null, "updatedBy": { id, name }|null }`. `Settings`: `{ discountStacking: boolean, khqrHoldMinutes, transferHoldHours, membershipGraceDays, defaultCompletionRules: CompletionRules }`. `CompletionRules` is the type in the batch section. Defaults: `false` (proposed, D17), `30`, `48` (proposed, D31), `3` (proposed, D15), `{ minAttendance: 80, assessment: "none", passMark: null }` (proposed, D26).

### PATCH /api/admin/settings

Status: draft
Auth: admin
Request: any of the `Settings` fields.
Response: `200` with the same body as `GET`. New values apply to new enrollments, payments and courses; running holds, stored quotes and existing course rules do not change.
Errors: `400 { "errors": { field: key } }` with key `settingInvalid`. Whole numbers: `khqrHoldMinutes` 5 to 120, `transferHoldHours` 1 to 168, `membershipGraceDays` 0 to 30. `defaultCompletionRules` uses the course error keys (`minAttendanceInvalid`, `assessmentInvalid`, `passMarkInvalid`).

### GET /api/admin/audit-log

Status: draft
Auth: admin
Request: optional `actorId`, `objectType` (`enrollment|payment|refund|membership|plan_price|pass_price|promotion|group_registration|reconciliation|course|batch|attendance|assessment|certificate|course_access|trainer|event|inquiry|user|settings`), `objectId`, `from`, `to`, `page`, `pageSize`.
Response: `200 { "entries": [{ id, at, actor: { id, name, role }|null, action, objectType, objectId, changes: [{ field, from, to }], reason: string|null }], "total", "page", "pageSize" }`, newest first. `actor` is null for jobs and Bakong, and keeps the name of a deleted account. Passwords, tokens and student contact details are never stored in `changes`.
Notes: read-only. There is no endpoint to edit or delete an entry. The user filter reads its options from `GET /api/admin/users`.

---

## Phase 2 admin design additions (2026-12-22 draft)

> Status: **draft**, proposed by the frontend. The admin design shows data and actions that the sections above do not have. Until the backend agrees, only the mocks support them.

**Payments.** Each item of `GET /api/admin/payments` adds:
- `hasProof: boolean`. The file link still comes only from `GET /api/admin/payments/:id`.
- `receivedCents: number|null`: the USD amount the bank or Bakong reported; null if none was reported or it was another currency.
- `checkedBy: "finance"|"bakong"|null` and `checkedAt: string|null`: the last staff approve, reject or refund, otherwise the automatic Bakong confirmation.

**Memberships.** `AdminMembership` adds `createdAt`, `discountPercent`, `paymentMethod: "khqr"|"bank_transfer"`, `savedCents` (total member discount received), `memberCourseCount`, `reminderSentAt: string|null` (cleared on renewal or extension) and `payments: [{ id, at, amountCents, status: "pending_verification"|"paid"|"failed" }]`, newest first. `summary.expired` and `byPeriod[].expired` in the report leave out members who cancelled.

### POST /api/admin/memberships/:id/reminder

Status: draft
Auth: admin
Response: `200 { "membership": AdminMembership }`. Emails the renewal reminder, sets `reminderSentAt`, audited.
Errors: `404 { "code": "membership_not_found" }`; `409 { "code": "invalid_status" }` unless `active` or `expired`.

### POST /api/admin/memberships/:id/resume

Status: draft
Auth: admin
Response: `200 { "membership": AdminMembership }`. Undoes a cancellation while paid days remain; audited.
Errors: `404 { "code": "membership_not_found" }`; `409 { "code": "invalid_status" }` unless `cancelled` with `benefitActive`.

### Discount codes

`PromoCode`: `{ code, percentOff: number|null, amountOffCents: number|null, scope: "all"|"ai"|"law"|"webinars"|"bus_hr", startsOn: "YYYY-MM-DD"|null, endsOn: "YYYY-MM-DD"|null, maxUses: number|null, usedCount, status: "live"|"scheduled"|"paused"|"draft"|"ended" }`. Exactly one of `percentOff` (1 to 100) and `amountOffCents` (1 or more) is set. Dates are Cambodia days and `endsOn` is included. `code` is 3 to 20 letters and digits, stored in upper case, unique. The server works out `status`: draft until scheduled, then ended (past `endsOn` or used up), paused, scheduled or live. `usedCount` goes up when a payment is verified. A code never combines with another discount; the largest one applies. A single online course accepts a code (D59, `POST /api/me/online-courses/:code/order`). The checkout of a seat does not yet: `POST /api/pricing/quote` needs a `code` field.

### GET /api/admin/promo-codes

Status: draft
Auth: admin
Response: `200 { "promoCodes": PromoCode[], "standing": { memberPercent, earlyBirdPercent, earlyBirdDays, groupTiers }, "summary": { since: "YYYY-MM-DD", uses, discountGivenCents } }`, newest first. `standing` is read from the settings.

### POST /api/admin/promo-codes

Status: draft
Auth: admin
Request: `{ code, percentOff, amountOffCents, scope, startsOn, endsOn, maxUses }`
Response: `201 { "promoCode": PromoCode }` with status `draft`. Audited.
Errors: `400 { "errors": { field: key } }` with keys `codeRequired`, `codeInvalid`, `codeTaken`, `amountInvalid`, `scopeInvalid`, `datesRequired`, `endsBeforeStart`, `endsInPast`, `maxUsesInvalid`.

### POST /api/admin/promo-codes/:code/:action

Status: draft
Auth: admin
Request: `action` is `pause` (from live), `resume` (from paused), `stop` (from scheduled, back to draft) or `schedule` (from a draft whose dates have not passed).
Response: `200 { "promoCode": PromoCode }`. Audited.
Errors: `404 { "code": "promo_code_not_found" }`; `409 { "code": "invalid_state" }`.

### POST /api/admin/promo-codes/check

Status: draft
Auth: admin
Request: `{ isMember: boolean, earlyBird: boolean, attendeeCount, code: string|null }`
Response: `200 { "check": { coursePriceCents: 4000, totalCents, lines: [{ source: "member"|"early_bird"|"group"|"code", amountCents, applied }], code: { code, status }|null } }` for a sample $40 course. Largest discount first; only the first is `applied`. Nothing is stored.
Errors: `404 { "code": "promo_code_not_found" }`; `409 { "code": "quote_required" }` from 20 attendees.

**Certificates.** Proposed: `GET /api/certificates/:number/pdf` gives staff the PDF of a revoked certificate, marked REVOKED. A student still gets `409 certificate_revoked`.

**Settings.** `Settings` adds:
- `academy: { name, email, phone, timeZone, address, openingHours, languages }`, strings of 1 to 200 characters. These are public contact details, so the audit log may store their changes.
- `memberPercent` and `earlyBirdPercent` (0 to 100), `earlyBirdDays` (0 to 365).
- `groupTiers: [{ min, max: number|null, percent: number|null }]`; a null `percent` means a custom quote.
- `notifications: { registrationReceived, seatConfirmed, proofRejected, batchReminder, newRegistration, newProof }`, all boolean.

`PATCH` takes whole groups. New error keys: `required`, `tooLong`, `emailInvalid`, `percentInvalid`, `daysInvalid`.

---

## Phase 2 changes to Phase 1 endpoints (P2.0-08, P2.0-10, P2.1, P2.2, P2.4, P2.5 draft)

> Status: **draft**. When these rules and a Phase 1 entry above differ, these apply once the backend releases them. Every new request field is optional; one left out keeps the stored value, or the default on create. Every new response field is an addition, so Phase 1 screens keep working. Until payments are switched on in the backend, all enrollments follow the Phase 1 rules.

### Staff roles

- Every Phase 1 `/api/admin/*` endpoint returns `403 { "code": "forbidden" }` for any role not named in its Auth line, including `trainer` and `finance`. `/api/me/*`, `POST /api/enrollments`, `POST /api/pricing/quote` and `POST /api/group-registrations` return the same for every staff role.
- `POST /api/auth/login` and `GET /api/auth/me`: `role` is `student|trainer|coordinator|finance|admin`. Clients treat an unknown role as having no access.
- There is exactly one `admin` account (D57). This rule applies from Phase 1. The database enforces it. It is created, and handed over to another person, by a server command that is written to the audit log, never by an endpoint.
- `GET /api/admin/users`: `role` may be any staff role.
- `POST /api/admin/users`: `role` accepts `coordinator` and `finance`. `admin` and `trainer` return `403 { "code": "role_not_allowed" }`: the Admin creates trainer accounts with `POST /api/admin/trainers/:id/invitation` (P2.1-08), which links the `TRN-` profile.
- `DELETE /api/admin/users/:id`: accepts `coordinator`, `finance` and `trainer`. The Admin account cannot be deleted. Deleting a trainer account ends the trainer's sessions; the `TRN-` profile, assignments and past marks stay.

### Enrolling (`POST /api/enrollments`)

- Request adds optional `freeCourseCode`, a pick from `freeCourses` in the quote. It is used only if Buy 1 Get 1 is the discount that applies.
- Response adds `status`, `paymentStatus`, `holdUntil: string|null`, `payToken: string|null`, `quote: Quote|null` and `freeReference: "ENR-YYYY-NNNNNN"|null`.
- Paid course: `status: "pending"`, `paymentStatus: "pending"`. The price is worked out and stored now, and a seat is held until `holdUntil`, 30 minutes for KHQR (proposed, D31). The email has the pay link. The enrollment confirms by itself when the backend has verified the payment with Bakong (D54); no staff action is needed. `freeCourseCode` creates a second enrollment with a zero line that holds its own seat.
- Free course, or a total of 0: as in Phase 1, with `paymentStatus: "not_required"` and null `holdUntil`, `payToken`.
- New errors: `409 { "code": "payment_pending" }` when this person already has an unpaid enrollment with a live hold in this course. For a group enrollment the answer has no `payToken` and no link is emailed: only the organizer pays. Otherwise a signed-in student also gets its `payToken`, and for a guest the API only emails the link again to that address, at most once every 10 minutes per enrollment. New `429` rate limited, by IP address and by email. `409 { "code": "free_course_unavailable" }` when the free course is full, closed or not eligible. `course_full` now counts held seats.
- After a hold expires the person can enroll again: a new reference and today's price.

### Enrollments and registrations

- `GET /api/me/enrollments`: each item adds `paymentStatus`, `holdUntil: string|null`, `payToken: string|null` and `totalCents: number|null` (null when `not_required` or `grandfathered`). For an enrollment made by a group registration, `payToken` and `totalCents` are always null: only the organizer pays and sees amounts.
- `AdminRegistration` and `AdminStudentEnrollment` add `paymentStatus` and `holdUntil: string|null`. No amounts: Coordinators have no payment access.
- `GET /api/admin/registrations`: optional filter `paymentStatus` (an `EnrollmentPaymentStatus`).
- `PATCH /api/admin/registrations/:reference`: confirming is allowed only when `paymentStatus` is `not_required`, `grandfathered` or `paid`. Any other value, including `refunded`, `partially_refunded`, `failed` and `expired`, returns `409 { "code": "payment_required" }`; the student enrolls again. Cancelling releases the seat, expires a `pending` payment and sends a submitted one to `under_review`, but returns no money: Finance makes the refund.
- Cancelling one enrollment of a group releases only that seat and leaves the group payment open; the stored total does not change. If it was the last active enrollment, the payment is closed as for a single enrollment and the group becomes `expired`. For a paid group, Finance makes a partial refund, and `cancelReferences` may name enrollments that are already cancelled.
- Phase 1 enrollments (proposed, D36): the backfill sets `grandfathered` for paid courses and `not_required` for free ones. `status` does not change, there is no hold, pay link or email, and nobody is asked to pay.

### Courses

- `CourseItem` adds `priceCents`, `memberPriceCents: number|null` (null if the course has no member discount), `yourPriceCents` (for this visitor: member or public, with the promotion that applies) and `promotion: { type, name, percentOff: number|null, endsAt, priceCents: number|null }|null` for the badge. `fee` stays in dollars. A signed-in response is not cached publicly.
- `seatsLeft` and `status` count held seats as taken.
- `AdminCourse` and `CourseInput` add `memberDiscountEligible: boolean` (default `true` when missing). A changed `fee` never alters a stored quote.

### Batches, trainers and certificates

- `GET /api/courses`, `GET /api/courses/:code`: `CourseItem` and each item in `batches` gain `batchStatus: BatchStatus`. The Phase 1 `status` stays: open maps to `open` or `few`; full maps to `waitlist` with `seatsLeft: 0`; closed, running, completed and cancelled map to `closed`. `seatsLeft` now also subtracts held seats (proposed, D31). Cancelled batches leave the catalog and `batches`; their detail page still answers, with `batchStatus: "cancelled"`. The meeting link is never in a public response.
- `POST /api/enrollments`: a held seat (`heldSeats`) counts as taken (proposed, D31), and `registration_closed` also covers closed, running, completed and cancelled batches. A full batch returns the existing `course_full`.
- `GET /api/me/enrollments`: items gain `batchStatus`, `meetingUrl: string|null` and `sessions: [{ startsAt, endsAt, topic, location, meetingUrl }]`. For any status other than `confirmed`, or a cancelled batch, `meetingUrl` is null and `sessions` is empty. Confirmed guests get the link in the confirmation email.
- `AdminCourse` and `CourseInput` gain `completionRules: CompletionRules`, default on create: `defaultCompletionRules` from system settings, which starts as `{ minAttendance: 80, assessment: "none", passMark: null }` (proposed, D26). The create form leaves the field out to use the default; the response returns the stored rules. Same edit rights as the rest of the course (D4). New error keys: `minAttendanceInvalid`, `assessmentInvalid`, `passMarkInvalid`. A change applies to later eligibility checks and never touches issued certificates.
- `AdminCourse` gains `batchStatus: BatchStatus`. `trainerId` stays as the lead trainer; writing it replaces only the lead and keeps the other assigned trainers. Writing null removes the lead; the next assigned trainer, if any, becomes the lead and is returned as `trainerId`.
- `PATCH /api/admin/courses/:id` can also return `409 capacity_below_seats` and `409 sessions_outside_dates`, as in `PATCH /api/admin/batches/:id`, because both edit the same record.
- `POST /api/admin/courses/:id/publish` sets `batchStatus` to `open`, or `closed` if the deadline has passed.
- `POST /api/admin/courses/:id/archive` does not change `batchStatus`, seats or enrollments. Attendance, results and certificates still work on an archived course.
- `PATCH /api/admin/registrations/:reference`: cancelling frees the seat and can move the batch from `full` to `open`. Confirming takes a seat and checks held seats too. Confirming in a batch that is completed or cancelled returns `409 { "code": "invalid_status" }`. Cancelling moves no money.
- `GET /api/admin/students/:studentId`: `AdminStudentEnrollment` gains `attendanceRate: number|null` (attendance per student, P2.5-03).
- `DELETE /api/admin/trainers/:id`: `trainer_in_use` covers every assigned trainer, not only the lead. New `409 { "code": "trainer_has_account" }` while the trainer has a login; an Admin removes the account first. Deleting a trainer cancels any open invitation.
- `DELETE /api/admin/courses/:id`: new `409 { "code": "course_in_use" }` while the batch has a pending or confirmed enrollment and is not completed or cancelled. Cancel the batch first, which starts the refunds. Payments, invoices and issued certificates of a deleted course stay readable.

---

## Phase 3 online learning endpoints (D58 draft)

> Status: **draft**. Frontend proposal for the online LMS. The backend has not reviewed it. Answers here are personal: `Cache-Control: no-store`.

### GET /api/me/learning

Status: draft
Auth: student
Request: none.
Response: `200 { "courses": LearningCourse[], "pass": LearningPass|null }`. Every course bought by or granted to the student, and pass courses once started. A course stays in the list after its access ends, with its progress. `canAccess` (P3.2-01) decides whether it is locked. Last opened first, completed courses last.
`LearningCourse`: `{ code, title, category, completedAt: string|null, access: [{ source: "purchase"|"pass"|"grant", expiresAt: string|null }], locked: "expired"|"pass_ended"|"not_in_pass"|"refunded"|"revoked"|null (`not_in_pass`: the course left the pass, so renewing would not open it), modules: [{ title, steps, stepsDone }], next: LearningStep|null, certificate: { status: "not_ready"|"awaiting_approval"|"issued", lessonsDone, lessons, quizzesPassed, quizzes, finalQuiz: "locked"|"open"|"passed"|null, approval: boolean, remainingSeconds } }`. `steps` counts lessons and quizzes together, the final quiz in the last module. `quizzes` leaves out the final quiz, and `finalQuiz` is null when there is none. `access` has every source that works now, so a purchase stays visible beside a pass; it is empty when `locked` is set. A completed course can still wait for an Admin to approve its certificate (D41). `expiresAt` is null for `pass`, whose end is in `LearningPass`. `revoked` is only for access that an Admin took away, and hides buying; after `expired`, `pass_ended` and `refunded` the student can buy the course again.
`LearningStep`: `{ id, kind: "lesson"|"quiz", title, moduleNumber, stepNumber, positionSeconds, durationSeconds, thumbnailUrl: string|null }`, the unfinished step the student opened last, else the first step that is not done. Null when no step is open work, and while the course is locked.
`LearningPass`: `{ status: "active"|"grace"|"cancelled", currentPeriodEnd, graceUntil: string|null, courseCount, renewalPriceCents: number|null }`, following the membership states. Null when the pass gives no access. `courseCount` is the number of pass-eligible published courses. `renewalPriceCents` is what this student pays to renew now, which can differ from `passOffer`; null when they cannot renew now.
Never included: video URLs, playback tokens and quiz answers.
Errors: `401`, `403 { "code": "forbidden" }` for staff.

### GET /api/me/learning/certificates

Status: draft
Auth: student
Request: none.
Response: `200 { "certificates": LearningCertificate[], "next": LearningCourse|null }`. Every certificate issued for the student's online courses, newest `issuedAt` first, and the course still working toward one.
`LearningCertificate`: `{ number, status: "valid"|"revoked", courseCode, courseTitle, category, studentName, trainerName, completedAt, issuedAt, revokedAt: string|null, lessons, quizzes, verificationUrl }`. Every field is a snapshot from when the certificate was issued, so a later course or trainer edit does not change it. `quizzes` counts the module quizzes and the final quiz. `verificationUrl` is the full `/verify/<token>` link. A revoked certificate stays in the list with `revokedAt` set and cannot be downloaded.
`next` is the first course in `GET /api/me/learning` order that is `awaiting_approval`, or that is in progress and not `locked`; null when there is none. A course the student can no longer open is skipped, unless its certificate waits for approval. Its `certificate` counts the progress toward the certificate.
The PDF is `GET /api/certificates/:number/pdf` (Phase 2), which also accepts online certificates; the QR link opens `GET /api/verify/:token`.
Never included: the verification token apart from inside `verificationUrl`; the revoke reason.
Errors: `401`, `403 { "code": "forbidden" }` for staff.

### GET /api/me/online-courses

Status: draft
Auth: student
Request: none. Search and filters run in the browser while the list is short.
Response: `200 { "courses": LibraryCourse[], "pass": LearningPass|null, "passOffer": { priceCents, courseCount }|null }`. Every published online course, and unpublished ones this student can still open. `passOffer` is null while the pass is not on sale.
`LibraryCourse`: `code`, `title`, `category`, `completedAt`, `access`, `locked`, `modules` and `next` as in `LearningCourse`, plus `{ trainer, lessons, quizzes, durationSeconds, priceCents, yourPriceCents, promotion, passEligible, accessPeriod: { count, unit: "day"|"month" }, published: boolean, certificateStatus }`. `trainer` is `{ id: string|null, name }`; `id` is null for a team of the Academy. `quizzes` counts the final quiz here, so `lessons + quizzes` is the number of steps. `yourPriceCents` is what this student pays now, after the member benefit or the promotion that applies (D17, D35), else `priceCents`. `promotion` is as in `CourseItem`. `access` is empty when the student cannot open the course. `next` is then null; for a course that is open but not started it is the first step. `certificateStatus` is `certificate.status` of `LearningCourse`. `accessPeriod` is how long a purchase opens the course (D37). `published` is false for a course that is no longer offered and that this student can still open. The learning pass page uses this answer too, with `GET /api/membership/plan`; the member discount never applies to the pass (D35).
Never included: video URLs, playback tokens and quiz answers.
Errors: `401`, `403 { "code": "forbidden" }` for staff.

### GET /api/me/online-courses/:code

Status: draft
Auth: student
Response: `200 OnlineCourse`: every field of `LibraryCourse`, plus `{ description, level, language: "km"|"en", captions: ("km"|"en")[], materials: string|null, finalQuiz: boolean, certificate: boolean, syllabus: [{ title, steps: [{ id, kind: "lesson"|"quiz", title, durationSeconds, questions: number|null, state }] }], pass, passOffer, passCategories }`. `level` has the values of `CourseItem`. `materials` is one line of text. `passCategories` has the departments of the pass courses.
`state` is decided by the API (`canAccess`, P3.2-01): `free` is a preview lesson of a course the student cannot open, `locked` cannot be opened, `open` can, `done` is finished and can be opened again.
Never included: video URLs, playback tokens, download links and quiz answers.
Errors: `401`, `403 { "code": "forbidden" }` for staff, `404 { "code": "course_not_found" }` for an unknown course, and for an unpublished one this student cannot open: unpublishing never removes access (P3.1-06). Lessons and playback follow the same rule.

### POST /api/me/online-courses/:code/order

Status: draft
Auth: student
Request: `{ "promoCode"?: string|null }`, or no body. Left out keeps the code of the open order, null removes it. The API sets the price: `yourPriceCents` at this moment, less a code, stored in the order.
Promotions (P3.2-06, proposed): the same pricing function as for a seat, for one person. Only `early_bird` and `fifty_off` cover an online course, by its code or its category; `buy_one_get_one` and `group` never do, and an online course is never the free one. Library, course page, catalog and order give the same price. An order counts toward `maxUses` like a seat order, also when nothing had to be paid; the student's own open order does not count against them.
Discount code (D59, proposed): scope `all` covers every online course, `ai`, `law` and `bus_hr` by category, `webinars` none; never the pass. The code is compared with the total that every other discount takes off, also with stacking on. Only when it takes off more does it apply, and then alone: every other discount gets `applied: false` with `lower_than_applied`. A fixed amount is at most the price. An open order holds one use until it is paid or closed, and a closed order while Finance still checks its payment, so `maxUses` counts paid and held uses in one atomic step; `usedCount` shows paid ones. The student's own open order does not count against them. A code left out that has ended or is no longer the largest is dropped without an error. That happens on this endpoint only: a pay link that is already open keeps the price it shows until `payBy`, as with a promotion. Library, catalog and course page never show a price with a code.
An open order without a payment that is running, being checked or paid is replaced when the price, the discount that applies or the access period has changed. The order stores `accessPeriod`, and `CheckoutOrder.accessPeriod` returns it (null for every other type).
When the price is 0 (for example a member discount of 100%), there is no payment: the answer is `201 { "payToken": null }` and the course is open for `accessPeriod` from now.
Response: `201 { "payToken" }` for a new order, `200 { "payToken" }` with the same link while an order for this course is open, or while Finance still checks its payment: a student never gets two at once. The student pays on `GET /api/pay/:payToken` and `POST /api/payments` like every other order, with `type: "online_course"`, `courseCode` set, `startsAt` null and no seat. `payBy` is 48 hours after the order (proposed, as D55).
When the payment is verified the course opens for the `accessPeriod` stored in the order, counted from `paidAt`. While it is open it cannot be bought again, so extending it early (D37) has no endpoint yet. A full refund closes the course (`refunded`); a partial refund does not (proposed, D43). `CheckoutOrder.reference` is `ONL-YYYY-NNNNNN` (proposed).
Errors: `401`; `403 { "code": "forbidden" }` for staff; `400 { "errors": { "promoCode": "codeInvalid"|"codeNotForCourse"|"codeNotBetter" } }` (`codeInvalid` for unknown, not live and used up alike); `404 { "code": "course_not_found" }`, also for an unpublished course, unless an order from before is still open: that one is returned unchanged; `409 { "code": "payment_started" }` for another code while a payment runs or is checked; `409 { "code": "course_unavailable" }` for another code on an order kept after unpublishing; `409 { "code": "already_owned" }` while a purchase or a grant is open (access through the pass does not count); `409 { "code": "access_revoked" }` after an Admin took the access away.

### POST /api/me/learning-pass/order

Status: draft
Auth: student
Request: none. One endpoint for a new pass and for the next month: the API knows which one it is.
Response: as above, with `type: "learning_pass"`, `courseCode: null` and `reference` `PASS-YYYY-NNNNNN` (proposed). The price is `renewalPriceCents` for a student with a pass, else `passOffer.priceCents`; the member discount never applies (D35). `payBy` is 48 hours after the order, or `graceUntil` in the grace days. When the payment is verified the pass runs for one month from `paidAt`, or from the old `currentPeriodEnd` when it is paid before the grace days end. A bank transfer counts from the moment it was submitted, and the grace days last while Finance checks it, if it was sent before they ended. A later transfer opens nothing until it is approved. Three grace days, no automatic charge (proposed, D15, D55). A full refund takes back the month it paid for.
An open order without a payment that is running, being checked or paid is replaced when the price has changed (D60).
Errors: `401`; `403 { "code": "forbidden" }` for staff; `409 { "code": "already_active" }` while there is nothing to renew; `409 { "code": "pass_unavailable" }` while the pass is not on sale.

### GET /api/me/online-courses/:code/lessons/:lessonId

Status: draft
Auth: student
Response: `200 OnlineLesson`: `{ code, courseTitle, id, title, description: string|null, moduleNumber, durationSeconds, captions, state: "free"|"open"|"done", positionSeconds, watchedSeconds, requiredSeconds, files: [{ id, title, format: "pdf"|"word"|"powerpoint"|"excel", sizeBytes }], syllabus }`. `captions` and `syllabus` are as in `OnlineCourse`; the previous and next step come from `syllabus`. `positionSeconds` is where to start: 0 when the lesson was stopped at its end. `watchedSeconds` counts every second of the video that was really played once. The lesson is done at `requiredSeconds`, which the API sets from the D41 percentage (90% proposed). For `free`, a preview, both are 0 and `files` is empty; preview time does not carry over after buying.
Never included: a video URL or playback token. Playback gets its own endpoint with a short-lived token (P3.1-04, D39). The lesson video is never listed as a file.
Errors: `401`, `403 { "code": "forbidden" }` for staff, `403 { "code": "no_access" }` when `canAccess` refuses, with nothing about the lesson in the answer, `404 { "code": "course_not_found" }` as in `GET /api/me/online-courses/:code`, `404 { "code": "lesson_not_found" }` for an unknown or unpublished lesson and for the id of a quiz.

### PUT /api/me/online-courses/:code/lessons/:lessonId/progress

Status: draft
Auth: student
Request: `{ "positionSeconds": number, "played": [from, to][] }`. `played` has the parts of the video that were played since the last save, in seconds. Sent every 10 seconds while something changed, on pause, at the end and on leaving the page (`keepalive`).
Response: `200 { "watchedSeconds", "done" }`.
Rules:
- Every number is finite and within `0..durationSeconds`, `from < to`, and there are at most 200 parts; else `400 { "code": "validation_error" }`.
- The API joins the parts, so sending one twice changes nothing. Moving the slider is not watching.
- A save credits at most `(now - anchor) x 1.5 + 5` seconds, never below 0: 1.5 is the highest speed of the player, and 5 is one allowance for a slow connection, not one for each save. The anchor is the later of `creditedUntil`, one value for each student over **all** lessons, and their first opening of this lesson. After crediting `c` seconds, `creditedUntil = max(now - 10 s, anchor + c / 1.5)`, which can lie ahead of now. So a repeated save gains nothing, and a late one loses nothing up to 10 seconds. Reading the anchor, crediting and storing are one atomic step for each student.
- More is not credited, so two lessons played at once are credited too little. This proves that time passed, not that someone watched; the quizzes are the real check.
- The last save to arrive sets the position (latest device wins, P3.3-03). After a failed save the player sends the missing parts with its current position.
- A course counts as started once `watchedSeconds` is above 0, or a quiz was attempted. A save that adds no watched time to a lesson that has none changes nothing.
- A done lesson stays done. A new lesson or a replaced video does not clear `completedAt` or a certificate.
- This endpoint never issues a certificate. It only makes the student eligible (D41).
Errors: as for the lesson, and `403 { "code": "no_access" }` for a free preview. The player stops on `no_access`; after any other error it keeps playing and tries again.
Note on refunds (D43): "under 20% watched" must not rely on this endpoint alone, because a student can block it. Count the playback tokens too.

### GET /api/me/online-courses/:code/lessons/:lessonId/files/:fileId

Status: draft
Auth: student
Response: `200`, the file as an attachment with a `filename`, or a redirect to a short-lived signed URL (P3.1-05). `canAccess` runs on every request.
Errors: as for the lesson, `403 { "code": "no_access" }` for a free preview, `404 { "code": "file_not_found" }` for a file that does not belong to this lesson and course.

### GET /api/me/online-courses/:code/quizzes/:quizId

Status: draft
Auth: student
Response: `200 OnlineQuiz`: `{ code, courseTitle, id, title, moduleNumber, final: boolean, state: "open"|"done", questionCount, passMark, triesPerDay, triesLeft, nextTryAt: string|null, minutes: number|null, attempt: { id, questions: [{ id, kind: "single"|"multiple", text, options: [{ id, text }] }], answers: { [questionId]: optionId[] }, secondsLeft: number|null }|null, result: { attemptId, right, questionCount, passMark, passed, submittedAt, timedOut: boolean, review: [{ questionId, text, right: boolean, answer: string[]|null, lookAgain: string|null }]|null }|null, syllabus }`.
- Trainers write every question, option, right answer and `lookAgain` text in the course editor (P3.0-07j). Nothing generates questions.
- `triesPerDay` and `triesLeft` are null when the course has no limit; then `nextTryAt` is null too.
- True or false is a `single` with two options. `passMark` is a number of right answers. `done` means passed.
- `attempt` is the try in progress, `result` the try that passed, else the last one handed in. `state: "done"` can come with `result: null`. While a try is open, `questionCount`, `passMark` and `minutes` are those of that try.
- `minutes` is the time limit (`quizMinutes` of the course), null without one. `secondsLeft` is worked out when the API answers and rounded up, so a wrong clock on the student's device does not matter.
Never included: which options are right, while a try is open.
Errors: `401`, `403 { "code": "forbidden" }` for staff, `403 { "code": "no_access" }` when `canAccess` refuses (a free preview never opens a quiz), `403 { "code": "quiz_locked" }` for the final quiz until every other step is done, `404 { "code": "course_not_found" }`, `404 { "code": "quiz_not_found" }`, also for the id of a lesson.

### POST /api/me/online-courses/:code/quizzes/:quizId/attempts

Status: draft
Auth: student
Request: none. Response: `200 OnlineQuiz` with `attempt` set: a new try, or the one in progress. A student has at most one open try for each quiz (unique constraint). Starting counts as "attempted", so it starts the course, but uses no try.
Errors: as for `GET`, `409 { "code": "already_passed" }`, `409 { "code": "no_tries_left" }`.

### PUT /api/me/online-courses/:code/quizzes/:quizId/attempts/:attemptId

Status: draft
Auth: student
Request: `{ "answers": { [questionId]: optionId[] } }`, all answers so far. Response: `204`. Sent after every change; the last save to arrive wins.
Errors: as for `GET`, `400 { "code": "validation_error" }`, `404 { "code": "attempt_not_found" }`, also for a try of another student or quiz, `409 { "code": "attempt_closed" }`.

### POST /api/me/online-courses/:code/quizzes/:quizId/attempts/:attemptId/submit

Status: draft
Auth: student
Request: `{ "answers" }`, every question answered. Response: `200 OnlineQuiz` with the `result` of this try.
Rules:
- The server grades. `multiple` needs exactly the right options. These answers count, not the saved ones.
- A try keeps a copy of the quiz from when it started (questions, options, right answers, pass mark, `lookAgain`). An edit by the trainer changes neither its grade nor an old result.
- Unknown questions or options, an option twice, more than one option for a `single`, or a missing answer give `400`, here and (except the missing answer) in `PUT`. A `400` or `403` never closes, counts or deletes the try.
- Grading, closing and counting are one atomic step. Handing in the same answers again returns the same result and counts nothing; other answers give `409 { "code": "attempt_closed" }`.
- Three tries a day, unless the course has another limit. A try counts on the day it is handed in, by server time in Phnom Penh. `nextTryAt` is the next midnight there when none is left and the quiz is not passed.
- `answer` (the right options) is sent for a question answered right, and for all questions once the try passed. It is **not** sent after the last try of the day, because new tries come the next day (narrower than D40).
- A failed **final** quiz has `review: null`: right or wrong for each question would let a student find the answers by trying, and this quiz is the last automatic check before a certificate.
- When a lesson or quiz becomes done, the API checks the whole course in the same transaction. Once every required step is done it sets `completedAt`, only once, and moves the certificate from `not_ready` to `awaiting_approval` if the course gives one. Without `approveCertificates` the certificate service issues it at once and the status is `issued` (D41). `approval` in `LearningCourse.certificate` says which of the two applies. The status stays `issued` after a revocation; the certificate itself then says `revoked`.
- A course can be published only when each quiz has a question, `1 <= passMark <= questionCount`, and each question has two or more options with a right one (exactly one for `single`).
Errors: as for `PUT`.
Time limit (D40, proposed; P3.4-01, P3.4-02):
- A try stores its limit and its end when it starts. A later rule change never touches it. The page shows the limit before a timed try starts, and never starts one by itself.
- At the end the API closes the try with the answers saved so far: a missing answer is wrong, `submittedAt` is the end, `timedOut` is true, and it uses a try of that day. It can pass, and then does all that handing in does, also for the final quiz and its certificate, once. The backend needs a job for this: the student may never come back.
- There is no extra time. `PUT` and `submit` after the end give `409 attempt_closed`, except for the very same answers again, as above.
- When at the end the final quiz is locked again or the student has no access, the try is void: it does not pass, finishes nothing and uses no try.
Open: order shuffle (P3.4-01). Every try has the same questions.

### Course studio: /api/admin/online-courses (P3.0-07i, j, k)

Status: draft
Auth: `online.edit`: trainer (own courses only), coordinator, admin. `POST .../review`, `.../publish` and `.../unpublish`: coordinator and admin only (`online.review`). `POST /api/admin/online-courses` and `PUT .../sale`: admin only (`online.sale`).
Types: `frontend/src/features/admin/online-courses/api.ts`. Learners keep the live version; every edit goes to one draft per course until it is approved (D42).

| Endpoint | Request | Response |
|---|---|---|
| `GET /api/admin/online-courses` | none | `200 { "courses": ListedCourse[] }`: `StudioCourse` with `changes` |
| `POST /api/admin/online-courses` | `{ "title", "category", "level", "trainerId": string\|null, "description", "language": "km"\|"en", "priceCents", "accessPeriod", "passEligible" }` | `201 { "course": StudioCourseDetail }`, `availability: "new"`. Audited as `online_course.created` (D59) |
| `POST /api/admin/online-courses/:code/unpublish` | `{ "reason" }`, required, at most 500 | `200 { "course" }`, `availability: "unpublished"`. Audited (D59) |
| `POST /api/admin/online-courses/:code/publish` | `{ "reason" }`, required, at most 500 | `200 { "course" }`, `availability: "published"`. Only for an unpublished course. Audited (D59) |
| `GET /api/admin/online-courses/:code` | none | `200 { "course": StudioCourseDetail }` |
| `PUT /api/admin/online-courses/:code/draft` | `CourseDraft`, the whole draft | `200 { "course" }`, `version` + 1, `state: "editing"` |
| `PUT /api/admin/online-courses/:code/sale` | `{ "priceCents", "accessPeriod": { "count", "unit": "day"\|"month" }, "passEligible" }`, all required | `200 { "course" }`, `version` and `state` unchanged. Administrator only (`online.sale`) |
| `POST /api/admin/online-courses/:code/submit` | `{ "version", "note" }`, note required, at most 500 | `200 { "course" }`, `state: "in_review"` |
| `POST /api/admin/online-courses/:code/review` | `{ "version", "decision": "approve" }` or `{ "version", "decision": "send_back", "comment" }`, comment required, at most 500 | `200 { "course" }`. Approve publishes the draft; send back returns it to `editing` with `sentBack`. Audited |
| `POST /api/admin/online-courses/:code/videos` | `{ "version", "moduleId", "title", "fileName", "contentType", "size" }` | `201 { "course", "uploadUrl" }`: a new last lesson of the module, before the final quiz, with its video `processing` |
| `POST /api/admin/online-courses/:code/files` | `{ "version", "lessonId", "title", "fileName", "size" }` | `201 { "course", "uploadUrl" }`: a new file at the end of the lesson, `version` + 1, `state: "editing"` |
| `GET /api/admin/online-courses/:code/files/:fileId` | none | `200`, a file of the draft as an attachment, as in the student endpoint. For staff who may open the course |
| `GET /api/admin/online-courses/:code/results` | none | `200 { "results": CourseResults }`: counts only, no student names |
| `GET /api/admin/online-courses/:code/students` | `q`, `page`, `limit` | `200` paged `{ "students": StudentRow[] }`: everyone who has or had the course, last active first (D59) |
| `GET /api/admin/online-courses/:code/students/:studentId` | none | `200 { "progress": StudentProgress }` (D59) |

Rules:
- `availability` in `StudioCourse` is `new` (never approved), `published` or `unpublished`, apart from `state`. Learners never see a `new` course: `404` everywhere, and it cannot be given by hand. Approving a `new` course publishes it; approving a change to an unpublished one does not. `canPublish` says whether this person may unpublish or publish again.
- Unpublishing takes nobody's access away: a purchase or a gift opens the course to its end, and the pass opens it for a student who had started it, by a watched part or a quiz try (proposed). It leaves the library, the catalog, `courseCount` and `passCategories`. For everyone else it answers `404`.
- The server makes the code of a new course by D1, with the next free batch of its category and year in Phnom Penh. Scheduled and online courses share one row of numbers, deleted ones included, so every endpoint that makes a code reads both. After batch 99: `409 { "code": "codes_used_up" }`. The course starts with one module and an empty final quiz. Without a choice its first lesson becomes the free preview at the first approval.
- `StudentRow`: `{ studentId, name, stepsDone, steps, completedAt, lastActiveAt }`. `StudentProgress` adds `{ course: { code, title }, certificateStatus, canOpen, modules: [{ title, steps: [{ id, kind, title, done, watchedPercent, attempts, bestPercent }] }] }`. Never included: contact details, payments, refunds, how the student got in, and given answers. `q` searches name and student ID only. `404 { "code": "student_not_found" }` for a student who never had the course.
- `StudioCourseDetail` holds the right answers of every quiz. No student endpoint may return this type.
- `modules` in `CourseDraft` is `[{ id, title, steps: [{ id, title, files: [{ id }] }] }]`. A save has each step at most once, and the final quiz last. **A lesson or quiz that is left out is removed from the draft, a quiz with its questions**; the final quiz (`final` in `DraftStep`) cannot be left out. Learners keep a removed step until the draft is approved; what they did in it is kept in the database but no longer counts or shows. Modules and steps need a title. An id that starts with `new-` is a new module, or a new quiz with its questions under the same id in `quizzes`; both get their id from the server. Titles have at most 120 characters, questions and `lookAgain` 500, options 200. A question has 2 to 6 options with text and at least one right one (exactly one for `single`).
- `CourseDraft` also has `freeLessonId`, required: the free preview lesson (D60). It is a lesson of `modules`; null only while a new course has no choice yet. Anything else gives `freeLessonId: "freeInvalid"`. `free` in `DraftStep` is true for that lesson. Learners keep the old free lesson until the draft is approved. In `changes` it is `free_lesson`, with the old title in `from` (null for a course never published).
- `changes` lists every difference between the version learners see and the draft in review (`CourseChange`): modules, lessons and quizzes added, removed or renamed, a new order, each question added, removed or changed, each rule, each file added or removed, a right answer that changed (`right_answer`, by the text of the options, with the old and the new one) and captions a lesson lacks (`captions_missing`). A step that went to another module counts as a new order. A new quiz is one entry, without its questions. It is empty when `canReview` is false. The server works it out, so a trainer's note cannot hide a change, such as certificates without approval. It never goes to a student.
- Lesson files (P3.1-05): PDF, `.docx`, `.pptx` or `.xlsx`, no macro files, more than 0 and at most 50 MB, at most 10 for each lesson, title at most 120 characters. The API takes the format from the content after the upload, not only from the name. A draft with a file that is not uploaded and checked gives `409 not_ready` on submit. The content behind a file id never changes after its upload is finished, and the upload address then stops working, so nothing can be swapped after the review. A file left out of a save is removed from the draft; learners keep it until the draft is approved, so the stored file must stay until then. A file id that is not already on that lesson gives `filesInvalid`. Quizzes have no files. Students get only the files of the approved version, never with a free preview.
- "Preview as student" is a page of the frontend: it shows `StudioCourseDetail`, calls no student endpoint and saves nothing. `captions` in `StudioCourseDetail` has the languages the course promises.
- MP4 or MOV, at most 4 GB. The API checks the type and size again after the upload.
- `sale` holds the price, access period and pass. Only an Administrator changes it, with `PUT .../sale` (`canEditSale` in `StudioCourseDetail`). It is not part of the draft: it counts at once, without a review, also during one. Audited as `online_course.sale_changed` with the old and new values; a save that changes nothing writes no entry.
- `priceCents` is a whole number from 1 to 1,000,000, `count` at least 1 and at most 36 months or 1,095 days (proposed). Errors: `priceCents: "priceInvalid"`, `accessPeriod.count: "countInvalid"`.
- A new price or period never changes an order that someone started to pay, nor access already bought. Taking a course out of the pass closes it on the next request for students who only have the pass (P3.2-03); purchases and gifts stay open.
- Error fields are paths: `modules`, `modules.0.title`, `modules.0.steps.1.title`, `modules.0.steps.1.files`, `quizzes`, `quizzes.<stepId>.<i>.text`, `.options`, `.right`. Question and option ids are unique in their list; the server replaces those that start with `new-`.
- A video added to a module after the final quiz moves that quiz to the end of the module.
- The pass mark is `passPercent` of the questions, rounded up. `approveCertificates` is the opposite of `autoIssue` (D41).
- Approving publishes the lessons, quizzes and rules at once. A finished lesson, a passed quiz and an issued certificate stay so, also when the order or the rules change; new steps are open work. The API stores that a lesson is done; it does not work it out again from a later rule. A new step can lock the final quiz again: an open try is kept, and handing it in answers `403 quiz_locked` until the new step is done. A reorder does not change the free preview.
- An edit never changes a quiz try that already started, nor its result.
- `quizMinutes` in `rules` is 10, 20, 30 or null (no limit, the default), for every quiz of the course (proposed, D40). Saved versions without it count as null.
- `averageQuizPercent` in `StudioCourse` is the mean score of all quiz tries handed in, timed out ones included, null without any. In `CourseResults` each quiz has `attempts` (those tries) and `averagePercent` (their mean score), and the course has `averageDaysToFinish`: from the start of the course (first watched second or first try) to `completedAt`, over the learners who finished, null without any.
Errors: `400 { "errors": { [field]: key } }`, `403 { "code": "forbidden" }`, `404 { "code": "course_not_found" }`, also for the course of another trainer, `409 { "code": "version_conflict" }` for an old `version`, also in `review`, `409 { "code": "in_review" }` for a change during a review, `409 { "code": "nothing_to_review" }`, `409 { "code": "not_ready" }` while a video is processing or failed, a module is empty, a quiz has no question or the course has no lesson, `409 { "code": "invalid_status" }` for a review of a draft that is not `in_review`, and for `publish` or `unpublish` of a course in another `availability`. `reason: "reasonRequired"|"reasonTooLong"`.
For a file also `400 { "errors": { "file": "fileType"|"fileSize"|"fileLimit" } }`, `404 { "code": "lesson_not_found" }` and `404 { "code": "file_not_found" }`.
Open: uploading captions (P3.1-03), a description for each lesson in the editor, replacing the video of a lesson (after a failed upload, remove the lesson and add it again), and how the browser uploads the file and reports the end of it.

### Course access: /api/admin/course-access (P3.0-07l)

Status: draft
Auth: `access.manage`: Administrator only

| Endpoint | Request | Response |
|---|---|---|
| `GET /api/admin/course-access` | `page`, `pageSize` | `200` paged `{ "access": CourseAccess[] }`, one row for each student and course or pass, and one for each course given by hand |
| `POST /api/admin/course-access` | `{ "studentId", "courseCode", "until": "YYYY-MM-DD"|null, "reason" }` | `201 { "access" }`, open at once without a payment |
| `POST /api/admin/course-access/:id/extend` | `{ "reason" }` | `200 { "access" }`, 30 days added to the later of now and the current end |
| `POST /api/admin/course-access/:id/remove` | `{ "reason" }` | `200 { "access" }`, `status: "removed"`, closed at once |

`CourseAccess`: `{ id, studentId, studentName, kind: "course"|"pass", courseCode: string|null, title, status: "active"|"waiting"|"ended"|"removed", until: string|null, paidBy: PaymentMethod|null, canExtend, canRemove }`. `waiting` means Finance still checks the transfer. `paidBy` is null for access given by the Academy or free of charge.
Rules: the reason is required, at most 300 characters, and goes to the audit log (`objectType: "course_access"`). Removing access refunds nothing: a refund is made in Payments. An extension belongs to the payment it was given on: a full refund of that payment ends it, and refunded access cannot be extended. Paid months and extensions of the pass count in the order they came, so a renewal approved after an extension adds to it. Removing access also closes the open orders for it, after asking Bakong a last time; a transfer already sent goes to Finance to be returned. A removed course still opens through an active pass. A removed course answers `access_revoked` to a new order, a removed pass `pass_unavailable`. `canAccess` follows both decisions on the next request.
Errors: `400 { "errors": { "reason": "reasonRequired"|"reasonTooLong" } }`, `403 { "code": "forbidden" }`, `404 { "code": "access_not_found" }`, `409 { "code": "invalid_status" }` when `canExtend` or `canRemove` is false.
- `id` is opaque and must hold no personal data, because it is in the page address and the audit log. The mock uses the email of a sample account.
- Giving by hand (P3.2-09): courses only, not the pass. `until` is the last day, to its end in Asia/Phnom_Penh; null has no end and must be sent on purpose. A gift is its own row (`paidBy: null`), so extending or removing it changes nothing the student paid for. The student sees `source: "grant"`. Giving, and extending a gift, closes the open unpaid orders for the course, after asking Bakong a last time. After a gift ends or is removed the student can buy the course (`locked: "expired"`); a course removed from a purchase opens again through a gift. Audit action: `access.given`.
- Errors when giving: `400 { "errors": { "studentId": "studentRequired", "courseCode": "courseRequired", "until": "untilRequired"|"untilPast", "reason" } }`, `404 { "code": "student_not_found"|"course_not_found" }`, `409 { "code": "already_owned" }` while a purchase or a gift is open or Finance checks a transfer. Access through the pass does not count.
Open: an `Idempotency-Key` for `extend`, so a repeated request does not add 60 days.

### Phase 3 reports (D59)

Status: draft

`GET /api/admin/reports/learning`. Auth: `academy.manage`. Request: optional `from`, `to`, `category`, `groupBy` as in the other reports.
Response: `200 { "summary": { activeLearners, lessonsFinished, quizTries, quizPassPercent: number|null, coursesFinished }, "byPeriod": [{ period, activeLearners, lessonsFinished, quizTries, coursesFinished }], "byCourse": [{ code, title, category, activeLearners, lessonsFinished, quizTries, quizPassPercent, coursesFinished }] }`. A learner counts once in the summary, once in each period and once for each course, so `activeLearners` of the parts do not add up to the summary. No student names.

`GET /api/admin/reports/online-income`. Auth: `finance.view`. Request: the dates and `groupBy` of `GET /api/admin/reports/finance`.
Response: `200 { "single": IncomeRow, "pass": IncomeRow, "byPeriod": [{ period, singleNetCents, passNetCents }], "byCourse": [{ code, title, sold, netCents }] }` with `IncomeRow`: `{ sold, paidCents, refundedCents, netCents, sharePercent: number|null }`. The same rules as the finance report, so the two nets add up to its `online_course` and `learning_pass` types for the same dates. `sharePercent` is the share of net, null when the total is not above 0 or one net is below 0.

### Phase 4 KPI dashboard (D63)

Status: draft. No endpoint of its own: `/admin/kpis` reads `reports`, `reports/attendance`, `reports/certificates`, `reports/memberships`, `reports/finance` and `reports/learning`, each for the chosen dates and for the equally long range before them. Each keeps its own permission. The page itself needs the new permission `kpi.view`, which only the Administrator has. A read-only Management role would also need read access to all six reports.

### Changes to GET /api/courses (online courses in the public catalog)

With the LMS on, the list also has the published online courses, with `mode: "online_video"` (P3.1-01) and `{ description, lessons, durationSeconds, createdAt: "YYYY-MM-DD" }`, counted from the version learners see. A new course is in it from its first approval and an unpublished one is not, also in `total`, `totalPages` and `categoryCounts` (D60). `minFee`, `maxFee` and `sort=fee` use `fee`, the normal price saved last, in dollars and possibly with cents. `trainer` is `{ id: string|null, name }`. `part`, `durationKind`, `durationLabel`, `startsAt`, `endsAt`, `deadline`, `venue`, `status` and `seatsLeft` are null for them, and `audience` is empty. `GET /api/courses/:code` answers `404` for them. `format` also accepts `online_video`. A date, duration or audience filter leaves them out; `avail=open` keeps them. With `sort=start`, one online course follows every two scheduled courses. Prices are as in `CourseItem`, with the member price (D35) and the promotion that applies (P3.2-06).

---

## Other endpoints

Public catalog, inquiry, admin and event endpoints are not part of T4.1; add them here as they are agreed.
