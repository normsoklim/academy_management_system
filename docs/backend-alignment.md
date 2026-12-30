# Backend changes needed to match the frontend

Date: 2026-12-24. For: the backend developer.

This compares your "AA Academy API Documentation" (version 1.0) with `docs/api-contract.md`, which the frontend is built on, and with the project plan PDF. It is based on your document only, because the backend code is not in this repository. Your document gives few request and response bodies, so some items may already be solved in the code. If so, tell us and we will remove them.

**Result:** the contract has 133 endpoints. 18 exist in your document with the same method and path, and none of those 18 can be connected yet because the shared rules in section 1 differ.

**Proposal:** keep your database and services. Add controllers that return what `docs/api-contract.md` describes. The exact fields, error codes and rules are there; this file lists only the differences. The contract is still a draft, so if a rule does not work for you, propose a change before building around it.

## 1. Fix first: these affect every request

| # | Your document | Frontend needs |
|---|---|---|
| 1 | Prefix `/api/v1`, port 4000 | Prefix `/api`, port 3001. Set `API_PREFIX=api` and `PORT=3001`. Swagger then moves to `/api/docs`, as planned |
| 2 | Tokens returned in the JSON body and sent as `Authorization: Bearer` | Tokens only in `httpOnly`, `Secure`, `SameSite=Lax`, `Path=/` cookies named `aa_access` and `aa_refresh`. JavaScript must never see them. Refresh and logout read the cookie, not the body |
| 3 | Access token lasts 3600 seconds | 15 minutes. The refresh token's 7 days already match |
| 4 | Success wrapped in `{ statusCode, message, data, timestamp, path }` | The plain body from the contract, for example `{ "events": [...] }` |
| 5 | Lists use `limit` and `meta: { page, limit, total, totalPages }` | Paged lists use `pageSize` and return `total`, `page`, `pageSize` beside the list. The public catalog returns `total`, `page`, `totalPages`, `categoryCounts` |
| 6 | Errors are English text: `{ message, details: [{ field, messages }] }` | `{ "code": "course_full" }` or `{ "errors": { "email": "emailInvalid" } }`. The frontend turns these keys into English and Khmer, so text alone cannot be used |
| 7 | Login returns a user without a role | `user: { id, name, email, role }` from login and `GET /api/auth/me`. Without `role`, no staff page opens |
| 8 | `firstName` and `lastName` | One `name` field in requests and responses |
| 9 | Unknown request fields are rejected (`forbidNonWhitelisted`) | Every contract field must be in the DTOs, including `locale`, `remember` and `linkGuestEnrollments`, or the request fails with 400 |
| 10 | Money as decimal strings (`"150.00"`) | Phase 2: whole US cents in `...Cents` fields. Phase 1 `fee`: a number in dollars |
| 11 | Values in capitals (`PUBLISHED`, `PRESENT`) | Lower case, using the contract's lists |

## 2. Rules that conflict with the plan or a decision

| # | Your document | Agreed rule | Source |
|---|---|---|---|
| 1 | The only checkout is ABA PayWay. Bakong has a webhook, but no endpoint creates a KHQR code | Bakong KHQR. The backend checks each payment with Bakong, and the registration then confirms itself | D54 |
| 2 | `POST /payments` and `/payments/payway/initiate` take `amount` from the caller | The server works out the amount from the stored price. The customer's browser never sends one | CLAUDE.md, contract |
| 3 | The course code is sent by the caller (`WEB101`) | The server generates it: `AI2601-101`. Unique, never reused | Plan PDF section 7, D1 |
| 4 | Levels are BEGINNER, INTERMEDIATE, ADVANCED | `preliminary` (part 1 to 3), `intermediate`, `advanced`, `expert` | Plan PDF section 7 |
| 5 | "Only Super Admin can create users", and roles can be created and edited | Fixed roles: `student`, `trainer`, `coordinator`, `finance`, `admin`. No super admin, and exactly one `admin` account | D57 |
| 6 | Register answers 409 "Email is already registered" | Always 202, so nobody can test which emails have an account | Contract |
| 7 | A refund has separate request, approve, process and complete steps, and nobody may approve their own | One step by Finance. Admin only reads payments, so with a single Accountant your rule would block every refund | D57, D29 (proposed) |
| 8 | Certificates can be `REVOKED`, but no endpoint revokes one. Public check by code only | Admin can revoke. Public check by QR token and by certificate number | Plan PDF sections 6 and 10 |

Please confirm the format of student, trainer, enrollment and certificate numbers. The plan needs `STU-2026-00001`, `TRN-2026-00001`, `ENR-2026-000001` and `CERT-2026-00001`.

## 3. Missing: no endpoint in your document

**Phase 1 (needed for the first launch)**

- Public trainers and events. Your `/trainers` and `/events` need a login; visitors must see them without one.
- Contact inquiries: `POST /api/inquiries` and the staff inbox.
- Student account: `/api/me/profile`, `/api/me/enrollments`, `/api/me/link-enrollments/*`.
- Admin dashboard, course code preview, trainer photo upload.

**Phase 2**

- Pay link and checkout: `/api/pay/:payToken`, `POST /api/payments` (creates the KHQR code), bank transfer with proof. `POST /api/pricing/quote` must work without a login.
- Seat holds: `holdUntil`, `payToken` and a `paymentStatus` on each enrollment.
- Group registration for 2 to 19 people, and quote requests from 20.
- Trainer invitations, `POST /api/auth/accept-invitation`, and the trainer's own batches.
- Test results and completion rules, which decide who may get a certificate.
- Payment reconciliation, `/api/me/payments`, system settings.
- Membership plan and price, grace period, extend, resume and reminder.

## 4. Exists, but the data differs

| Area | Difference |
|---|---|
| Catalog | You use `/public/courses/:slug`; the frontend uses `/api/courses/:code`. Your document shows only `page` and `limit`; the catalog also filters by category, level, duration, mode, fee, date, trainer, language, certificate, audience and status |
| Course | No part, language, audience, certificate flag, agenda, short/long duration or duration label |
| Batch | No venue or meeting link (required by plan PDF section 8). Dates have no time. Status needs `open`, `full` and `closed` as well |
| Sessions | You store a weekly pattern (day and time). The frontend shows and edits single dated sessions, and attendance belongs to those sessions |
| Enrollment | The frontend sends `courseCode`, not `studentId` and `batchId`. The same `POST /api/enrollments` serves guests and students. It needs `organization` and `position`. Status is only `pending`, `confirmed` or `cancelled`; payment is a separate field |
| Trainer | No photo, credentials, category or headline (photo and qualifications are in the plan PDF) |
| Event | No category or summary. `description` is a list of paragraphs |
| Verify email, reset password | You use a code typed with the email; the frontend uses a one-time link with a `token` |
| Payment status | Add `pending_verification`, `under_review`, `expired` and `partially_refunded` |
| Promotions | The frontend uses `early_bird`, `fifty_off`, `buy_one_get_one` and `group`, plus separate discount codes |
| Certificates | The frontend lists eligible students and issues in one step. You use request, approve, issue |
| Attendance | The four statuses match. The frontend has no submit, lock or excuse-request steps |
| Staff endpoints | The frontend calls `/api/admin/...` for all of them, including reports and the audit log |

## 5. Please check in your code

- `/users` and `/roles`, and event schedules, invitations, categories and announcements, list no permission. Can any signed-in student call them?
- Guest event registration is marked as needing a login.
- Guest enrollment is `/public/enrollments` in one place and `/public/enrollments/guest` in another.

## 6. Decide together

1. **Course and batch.** You store them separately, which fits the plan PDF. The frontend treats one code as one batch. Proposal: keep your two tables, and return one item per batch with the batch code as `code`. Add a shared course ID so batches of one course can be grouped.
2. **PayWay.** D54 says Bakong. If PayWay was chosen for a reason, such as easier approval, raise it now, before more is built on it.
3. **Database tool.** You use TypeORM; `CLAUDE.md` and `PLAN.md` say Prisma. This does not affect the frontend. If TypeORM stays, we correct our documents.

## 7. Not needed now

The frontend has no screens for learning modules and lessons (Phase 3), event registration (D12), recurring subscriptions (membership renews by hand, D55 proposed) or notification preferences. Please do not spend more time on these before sections 1 to 3.

## Suggested order

1. Section 1, tested with login, refresh, logout and `GET /api/auth/me`.
2. Generate `backend/openapi.json`, so both sides can compare automatically.
3. Phase 1: public pages, then enrollment and account, then admin.
4. Phase 2: batches, then payments with Bakong, then the rest.
