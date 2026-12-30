# A&A-AMS Plan: Phases 2 to 4

Source: `AA_ACADEMY_MANAGEMENT_SYSTEM_AA-AMS.pdf`, Draft 1.0, 16 Dec 2026, sections 5 to 17.
Phase 1 is in `PLAN.md`. This file covers the rest:

| Phase | Name | PDF estimate | Scope (PDF) |
|---|---|---|---|
| 2 | Operations and Payments | 6 to 8 weeks | Batch management, trainer access, attendance, $X membership, payment gateway, discount rules, receipts, certificates, finance reporting |
| 3 | Online Learning (LMS) | 8 to 10 weeks | Video course library, lesson modules, per-course purchase, monthly learning pass, access restrictions, quizzes, progress, online certificates |
| 4 | Analytics and Optimization | 6 to 8 weeks | Advanced dashboards, automated reminders, marketing workflows, corporate booking, feedback, recommendations, integrations, security hardening |

Do not start a phase until the previous phase's acceptance gate has passed. The PDF assumes sequential phases.

## How to use this file

- Task IDs look like `P2.3-06`: Phase 2, work package P2.3, task 6. Phase 1 IDs (`T3.4`) never clash with these.
- Packages `P2.0`, `P2.6`, `P3.0`, `P4.0` are not in the PDF's WBS. I added them for entry checks, decisions and release work that the PDF leaves implicit.
- Each task has an owner, what it depends on, and usually a "done when" line.
- Owners: **FE** = Saifudine (`frontend/`), **BE** = coworker (`backend/`), **BOTH** = both developers, **BIZ** = the business side (Sponsor, Product Owner, Finance Officer, Training Coordinator, Academic Team, Content Team). BIZ tasks block developer tasks, so they have dates in the lead-time table.
- Tick a box when the task is merged to `main`, not when the code is written. Log progress in `docs/progress.md`, decisions in `docs/decisions/`.
- Tasks are sized for half a day to one day. If one grows, split it here first.
- Decisions continue from Phase 1: `D15` onward. `D13` and `D14` were already used for other decisions (`docs/decisions/`), so payment provider and membership price are `D54` and `D55`. Each has a proposed default so work can start. A proposal is not an agreement; confirm it and record the answer.

## Honest read on the timeline

- The PDF's 26 to 34 weeks assumes the team in its section 4: UI/UX, frontend, backend, QA, finance, content. You have two developers and no QA. Plan for the **upper end of every range**, and treat the lower end as a bonus.
- **Phase 2 is the heaviest backend phase.** About 80 tasks, most of them money, rules and certificates where a mistake costs real money or trust. Phase 2 has a cut list (below) for when it slips.
- **Phase 3 is the biggest risk to the whole project.** A video player, access control, quizzes and a course builder in 8 to 10 weeks with two people is tight, and it is useless without real videos. The PDF rates incomplete content a High risk. Get pilot videos before Phase 3 starts.
- **BIZ answers are the usual cause of delay**, not code. The PDF rates payment-provider onboarding and discount ambiguity as High risks. Start them during Phase 1 (see the lead-time table).
- Phases 2 to 4 together are roughly 190 tasks. If the team stays at two people, either extend the dates or cut scope using the cut lists. Do not squeeze testing and security out to hold a date.

## Milestones (relative weeks from project start)

| Milestone | Target (PDF) | Evidence |
|---|---|---|
| M1 Phase 1 launch | Week 6 to 8 | Website and registration UAT sign-off (see `PLAN.md`) |
| M2 Phase 2 launch | Week 12 to 16 | Payment, membership and QR tests passed |
| M3 Phase 3 launch | Week 20 to 26 | LMS entitlement and learning UAT passed |
| M4 Phase 4 closeout | Week 26 to 34 | Analytics, security, handover approved |

Durations are planning estimates, not committed dates (PDF section 12).

## Start during Phase 1 (lead-time items)

These have waiting time that no developer can shorten. If they start only when the phase starts, the phase stalls.

| Item | Owner | Start by | Needed for |
|---|---|---|---|
| Choose a payment provider and apply for a sandbox account (D54) | BIZ + BE | Phase 1 week 2 | P2.0-05, all of P2.3 |
| Finance inputs: invoice format, refund policy, discount policy (PDF section 15) | BIZ (Finance) | Phase 1 week 4 | P2.3, P2.4 |
| Answers to D15 to D24 and D55 | BIZ | Phase 1 week 5 | P2.0-02 |
| Certificate template, signer, completion thresholds (D26, D27) | BIZ (Academic Team) | Phase 1 week 6 | P2.5 |
| Choose video hosting and open a trial account (D33) | BIZ + BE | End of Phase 2 week 2 | P3.0-02 |
| Pilot online course: 5 or more recorded lessons, slides, quiz drafts, usage rights | BIZ (Content Team) | End of Phase 2 week 4 | P3.0-05 |
| KPI definitions reviewed by Management (D44) | BIZ | End of Phase 3 week 4 | P4.0-02 |

## Standing rules for Phases 2 to 4

1. **Money is integer cents** in one currency (USD, D8). No floats. One rounding rule, in one utility, with tests.
2. **The server is the authority** on price, discounts, access and eligibility. The frontend displays; it never decides.
3. **One function per rule**: `price()`, `canAccess()`, `isActiveSubscriber()`, `isEligibleForCertificate()`. Every endpoint that needs the rule calls that function. No copies of the logic.
4. **Deny by default.** A missing permission or entitlement means no access.
5. **Append-only audit log** for every change to payments, refunds, prices, promotions, roles, entitlements, certificates. No edit or delete endpoint exists for it.
6. **Idempotent webhooks and jobs.** Replaying a payment callback or rerunning a job must not double-charge, double-send or double-issue.
7. **Table-driven tests first** for money, access and certificate rules. The advisor reviews these before merge (update `AGENT.md` routing: payments, pricing, entitlements, certificates and auth always go to the advisor).
8. **Migrations**: back up first, add before you remove, never drop a column in the same release that stops using it.
9. **Feature flags** (`FEATURE_PAYMENTS`, `FEATURE_MEMBERSHIP`, `FEATURE_LMS`, and so on) keep half-built features hidden on production until the phase launches.
10. **Time**: store UTC, display and schedule in `Asia/Phnom_Penh`.
11. **Real data now exists.** After Phase 1 launches, production holds real people. Never copy production data into development. Seed data stays fake.
12. **Update `CLAUDE.md` and `AGENT.md`** at the start of each phase: scope, boundaries, commands, and the advisor routing in rule 7.

## Roles by phase

Changed on 2026-12-22 (D57): Super Admin is merged into Administrator, and there is one Administrator account. On screen, Coordinator is "Trainer Management" and Finance is "Accountant". Roles become active like this:

| Role | Active from | What turns on |
|---|---|---|
| Visitor, Student, Coordinator, Administrator | Phase 1 | See `PLAN.md`. The Administrator also gets system settings and the audit log in Phase 2 |
| Subscriber | Phase 2 | Membership benefits (Phase 3 adds the learning pass) |
| Trainer | Phase 2 | Trainer portal: assigned batches, attendance, assessments. Phase 3 adds content publishing |
| Finance | Phase 2 | Payments, invoices, refunds, reconciliation |
| Management | Phase 4 | Read-only dashboards and exports |
| Corporate Admin (new, D47) | Phase 4 | Company seat booking and reports. **Not in the PDF**, needs sign-off |

## Where this plan adds to or departs from the PDF

Each needs the Sponsor's approval through change control (PDF section 13). Raise them at the Phase 2 decision workshop.

1. **Corporate Admin role** (Phase 4). The PDF's corporate portal (P4.3) needs a company user, but section 5 has no such role.
2. **One Administrator** (D57). The PDF has a Super Admin and an Administrator. They are one role with one account, which creates every other staff account.
3. **Seat hold** for unpaid enrollments (D31). The PDF has capacity and payment but not what happens in between.
4. **Manual bank transfer** with Finance verification (D22). The PDF lists bank transfer as a method to evaluate and requires staff verification, but gives no flow.
5. **Certificate lookup by number** (D28). The PDF allows lookup by "QR link or certificate reference". Sequential numbers (`CERT-2026-00001`) can be enumerated, so lookup by number shows less than lookup by token.
6. **Self-paced course codes** (D34). The code contains a batch number, which self-paced courses do not have.
7. **Coordinator creates courses** (from `claude/decisions/2026-12-16-aa-ams-phase1-roles.md`). Already outside the PDF; carries into later phases.
8. **Membership and learning pass interplay** (D35). The PDF lists them as separate offers but never says how they combine.

---

# PHASE 2: Operations and Payments

**Goal.** The Academy can run batches, take real payments, sell memberships, apply the four promotions correctly, track attendance, and issue certificates that anyone can verify by scanning a QR code. Finance can reconcile every transaction.

**Acceptance gate (PDF).** Correct payment and discount totals; verified certificate issuance and scan; finance reconciles transactions.

Phase 2 is done when all of these pass on staging with the payment provider's sandbox, and then once on production with a small real payment:

- [ ] Every row of the discount test matrix (P2.4-09) passes and Finance has signed the expected totals.
- [ ] A student pays for a course through the provider; the payment is marked paid only after server-side verification; an invoice and receipt are issued.
- [ ] A bank transfer is marked paid only by Finance. A screenshot alone never confirms a payment.
- [ ] A refund updates the payment, frees the seat and issues a credit note.
- [ ] Membership: purchase, renewal, cancellation and expiry work, and the 10% benefit applies only while active.
- [ ] A trainer marks attendance; the system computes who is eligible; an Admin issues a certificate; scanning its QR code on a phone shows Valid; after revocation it shows Revoked.
- [ ] The last seat in a batch goes to exactly one of two simultaneous buyers.
- [ ] Finance reconciles a week of transactions to the cent against the provider's report.
- [ ] Role tests pass for all Phase 2 roles. UAT signed off (milestone M2).

## Phase 2 permissions

R means read-only.

| Action | Student | Subscriber | Trainer | Coordinator | Finance | Admin |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| Pay for enrollment, join membership | ✓ | ✓ | | | | |
| View own payments, invoices, certificates, membership | ✓ | ✓ | | | | |
| Mark attendance, enter assessment results (assigned batches only) | | | ✓ | ✓ | | ✓ |
| Create and edit batches, sessions; assign trainers; manage rosters | | | | ✓ | | ✓ |
| Create and edit promotions; set membership price | | | | | | ✓ |
| Group registrations and quote requests | | | | | | ✓ |
| Verify bank transfers, issue refunds, reconcile, finance reports | | | | | ✓ | R |
| Issue and revoke certificates | | | | R | | ✓ |
| Create Coordinator, Finance and Trainer accounts | | | | | | ✓ |
| System settings, audit log | | | | | | ✓ |

## Phase 2 decisions

All of these block specific tasks. Defaults are proposals.

| ID | Question | Proposed default | Blocks |
|---|---|---|---|
| D54 | Payment provider and methods (PDF: KHQR-supported provider, bank transfer, card gateway) | **Bakong KHQR chosen on 2026-12-22**, confirmed automatically once the backend verifies the payment. Still open: cards, and manual bank transfer as a fallback. Verify its sandbox, callback signing, status-check API, refund API and fees before choosing | P2.0-05, P2.3 |
| D55 | Membership price `$X`/month and billing style | Price set by Management. Monthly manual renewal with a pay link, unless the provider supports recurring charges reliably | P2.2 |
| D15 | Membership rules: grace period, cancel (access until period end?), refund on cancel | 3 days grace; cancel keeps access to period end; no refund for the current period | P2.2-02 |
| D16 | Refund policy: window, full or partial, to which method, batch cancelled by the Academy | Full refund if the Academy cancels. Student cancel: full before the registration deadline, none after. Finance can override with a reason | P2.3-11 |
| D17 | Discount precedence (PDF: highest eligible discount only; stacking needs an admin setting). Does the 10% member discount compete with promotions? | Member 10% counts as one candidate; highest wins; stacking off by default | P2.4-01 |
| D18 | Buy 1 Get 1: value limit, who picks the free course, what happens if the paid course is refunded | Free course value at most the paid course's value; student picks; refund of the paid course cancels the free one | P2.4-05 |
| D19 | 50% off: price floor, whether member 10% applies on top | No stacking by default (D17); admin picks courses and dates | P2.4-04 |
| D20 | Early bird: percentage and what the deadline is measured against | 20% (proposal from the design handoff); measured at enrollment time, payment due within the seat hold | P2.4-03 |
| D21 | Group registration: tiers (suggested 2 to 4: 5%, 5 to 9: 10%, 10 to 19: 15%, 20+: quote), who pays, how attendees are collected, who approves | One organizer pays for all; attendee details collected by the organizer; 2 to 19 pay straight away without approval (settled 2026-12-23, `docs/decisions/2026-12-23-D21-groups-pay-straight-away.md`); 20+ becomes a quote request | P2.4-06 |
| D22 | Can a guest pay without an account? Bank transfer flow details | Yes, via a payment link in the confirmation email; transfer needs a reference and optional proof; Finance verifies | P2.3-05, P2.3-08 |
| D23 | Invoice and receipt format and numbering | `INV-2026-000001` and `RCP-2026-000001`, gapless yearly sequences, Finance provides the layout | P2.3-09 |
| D24 | Currency | USD only. KHR display is a later decision | P2.0-09 |
| D25 | Attendance method | Trainer marks per session (present, absent, late, excused). No QR check-in | P2.5-01 |
| D26 | Certificate completion rules | Per course: minimum attendance (proposal 80%) and, if required, an assessment pass mark. Academic Team approves values | P2.5-05 |
| D27 | Certificate template, signer, language | Academic Team provides template and signature image. English first; Khmer names must render | P2.5-08 |
| D28 | What public verification shows, and lookup by number | By token (QR): name, course title and code, dates, status. By number: status, course title and issue date only, no name, rate limited | P2.5-10 |
| D29 | Phase 2 permissions | The table above | P2.0-08 |
| D30 | Trainer data visibility in rosters | Names and organization only; contact details hidden | P2.1-09 |
| D31 | Seat hold for unpaid enrollments | Gateway checkout holds the seat 30 minutes; bank transfer 48 hours; then released | P2.1-03, P2.3-07 |
| D32 | Job queue | Redis and BullMQ (the earlier stack note deferred this to Phase 2) | P2.0-04 |
| D36 | What happens to Phase 1 enrollments in paid courses (they were taken with no payment) | Keep them as `confirmed, grandfathered` with no payment due; new enrollments follow payment rules | P2.0-10 |

## Suggested build order

Weeks overlap, so build in this order to avoid waiting on yourselves:

1. Decisions, production database, queue, roles, money utility (P2.0).
2. Batches, sessions, seat rules (P2.1). Roster and trainer portal can follow later.
3. **Pricing engine** (P2.4-01) as a pure function, early, with its tests. Everything that charges money depends on it.
4. Payments core: model, provider adapter, create payment, callback, checkout (P2.3-01 to 06).
5. Membership (P2.2) on top of payments.
6. Promotions, group registration, invoices, refunds (rest of P2.4, P2.3).
7. Attendance, then certificates (P2.5). Certificates do not depend on payments, so FE can start the certificate pages while BE finishes refunds.
8. Reports, audit viewer, hardening, UAT (P2.5 tail, P2.6).

## Weekly outline

| Week | Focus |
|---|---|
| 1 | P2.0 prep, P2.1 batches and sessions |
| 2 | P2.1 capacity, roster, trainer portal; pricing engine and tests |
| 3 to 4 | Payments core, checkout, callback verification; membership plan and states |
| 4 to 5 | Bank transfer, invoices, refunds, Finance portal; promotions |
| 5 to 6 | Group registration, discount matrix; attendance |
| 6 to 7 | Certificates, QR verification, reports, audit viewer |
| 7 to 8 | E2E, load and security checks, money audit, UAT, go-live |

## P2.0 Preparation (Week 1)

- [ ] **P2.0-01 Entry gate review** (BOTH). Phase 1 signed off (M1); production PostgreSQL ready (P2.0-03); payment sandbox account active; D15 to D36, D54 and D55 answered; Phase 1 known issues triaged. Done when: each item is ticked in `docs/progress.md`.
- [ ] **P2.0-02 Decision workshop** (BOTH + BIZ; open questions and proposed owners listed in `docs/decisions/2026-12-22-phase-2-open-decisions.md`, workshop not held). Walk through D15 to D36, D54, D55 and the "departs from the PDF" list with the Sponsor, Finance and the Academic Team. Done when: each answer is saved in `docs/decisions/`, and unanswered ones list an owner and a date.
- [ ] **P2.0-03 Production-ready PostgreSQL** (BE). Changed on 2026-12-22 from a managed database, because D14 keeps PostgreSQL self-hosted. Before real payments: automated backups copied off the server, point-in-time recovery (WAL archiving), disk and backup-failure alerts, one timed test restore. Done when: staging and production run on it and the restore is timed.
- [ ] **P2.0-04 Queue** (BE). Redis and BullMQ (D32). Move email sending to the queue with retries and a failed-job list. Done when: a forced email failure retries and shows in the log.
- [ ] **P2.0-05 Payment sandbox** (BE). Provider credentials in server env only; a hello-world charge in sandbox. Depends: D54.
- [ ] **P2.0-06 API contract v2** (BOTH; frontend draft added 2026-12-22, backend approval pending). Extend `docs/api-contract.md` for batches, memberships, payments, promotions, attendance, certificates. Done when: both approve in a PR.
- [ ] **P2.0-07 Schema v2** (BE). Add: Batch fields, Session, TrainerAssignment, Attendance, MembershipPlan, Subscription, Payment, PaymentEvent, OrderLine, Invoice, Receipt, Refund, Promotion, GroupRegistration, Certificate. Back up first (rule 8). Done when: migration runs on a copy of production data with no change to existing codes.
- [ ] **P2.0-08 Role expansion** (BOTH; frontend done on mocks 2026-12-22, backend pending). Add Subscriber, Trainer, Finance and settings permissions per the table (D29). Write the permissions table as automated tests. FE: navigation and route guards by role. Done when: every cell of the table is a test.
- [ ] **P2.0-09 Money utility** (BE). Integer cents, USD, one rounding rule, add and percent functions. Done when: tests include 5% of $33.33 and 10% of $0.99.
- [ ] **P2.0-10 Phase 1 enrollment backfill** (BE). Apply D36 to existing enrollments. Done when: every old enrollment has an explicit payment status and no student is asked to pay for an old enrollment by mistake.
- [x] **P2.0-11 Docs and flags** (FE). Update `CLAUDE.md` and `AGENT.md` for Phase 2 (scope, boundaries, advisor routing from standing rule 7). Add the feature flags (rule 9). Done when: a new Claude Code session reads the updated files and describes Phase 2 scope correctly.

## P2.1 Batch, schedule, capacity and trainer assignment (Weeks 1 to 3)

PDF WBS P2.1. Extends the Phase 1 Offering (D2).

- [ ] **P2.1-01 Batch model** (BE). Fields from PDF section 8: course, dates, trainer, capacity, venue or meeting link, registration deadline, status (draft, open, full, closed, running, completed, cancelled). Phase 1 offerings carry over. Done when: course codes are unchanged after migration.
- [ ] **P2.1-02 Sessions** (BE). Session per batch: date, start, end, topic, location or link. Generate from a weekly pattern; edit a single session. API and tests.
- [ ] **P2.1-03 Capacity and seat rules** (BE). Confirmed seats cannot exceed capacity, enforced in a database transaction. Unpaid enrollments hold a seat per D31. The deadline closes registration; status moves open to full automatically. Done when: 20 simultaneous requests for the last seat give exactly one winner.
- [ ] **P2.1-04 Trainer assignment** (BE). Assign one or more trainers to a batch. Warn (do not block) on overlapping sessions. A trainer sees only assigned batches.
- [x] **P2.1-05 Batch admin UI** (FE; built on mocks 2026-12-23). Batch list and form, session editor, capacity bar, status badges. Coordinator and Admin.
- [ ] **P2.1-06 Roster** (BOTH; frontend built on mocks 2026-12-23, backend pending). Participants per batch with enrollment status, CSV export, move a student to another batch (audited), cancel an enrollment.
- [x] **P2.1-07 Public batch display** (FE; built on mocks 2026-12-23). Course detail lists batches with seats left and deadline; full state; webinar meeting link shown only to confirmed enrollments.
- [ ] **P2.1-08 Trainer invitations** (BOTH; frontend built on mocks 2026-12-23, backend pending). Admin invites a trainer by email; trainer sets a password; account links to the existing trainer profile and `TRN-` ID.
- [x] **P2.1-09 Trainer portal shell** (FE; built on mocks 2026-12-22, checked in a browser 2026-12-24). "My batches", batch detail with sessions and roster per D30.
- [ ] **P2.1-10 Integration and tests** (BOTH). Create batch, assign trainer, public sees it, concurrency test passes.

## P2.2 Membership lifecycle and 10% benefit (Weeks 3 to 5)

PDF WBS P2.2. Depends: D55, D15. Needs the payments core (P2.3-01 to 06) before purchase works.

- [ ] **P2.2-01 Plan model** (BE). MembershipPlan: name, price in cents, monthly interval, active. Admin sets price with an effective date; a price change never alters a running subscription.
- [ ] **P2.2-02 State machine** (BE). States: pending_payment, active, grace, cancelled (access until period end), expired. Write `docs/membership-states.md` with a diagram. Done when: every transition has a test, including invalid ones.
- [ ] **P2.2-03 Purchase API** (BE). Create subscription and payment, activate on verified payment. Depends: P2.3-04.
- [ ] **P2.2-04 Renewal and expiry job** (BE). Daily job: move to grace, expire, remind 7 days and 1 day before. If recurring charges are not used, send a renewal pay link.
- [ ] **P2.2-05 The 10% rule** (BE). One function `isActiveSubscriber(user, at)` used by the pricing engine. Courses have a `memberDiscountEligible` flag (PDF: "eligible courses"). Done when: tests cover active, expired, cancelled-within-period and grace.
- [x] **P2.2-06 Membership page** (FE; built on mocks 2026-12-23). Replace the Phase 1 info page: price, benefits, terms, Join button; different states for visitor, student, subscriber.
- [x] **P2.2-07 My membership** (FE; built on mocks 2026-12-23). Status, next renewal, cancel with confirmation, renew, membership payment history.
- [ ] **P2.2-08 Admin membership** (BOTH; admin frontend built on mocks 2026-12-22). Subscriber list with status; manual extend or cancel with a reason (audited); plan price.
- [x] **P2.2-09 Member price display** (FE; built on mocks 2026-12-23, real prices need P2.4-01). Show the member price to subscribers and a "Member price" hint to others. Depends: P2.4-01.

## P2.3 Payments, invoices, refunds and reconciliation (Weeks 3 to 6)

PDF WBS P2.3. Depends: D54, D16, D22, D23. The PDF rule: payment is confirmed by a provider callback or by authorized finance staff, never by a student-uploaded screenshot alone.

- [ ] **P2.3-01 Payment model** (BE). Payment (`PAY-2026-000001`, type, amount, currency, status, method, provider reference, links to enrollment or subscription) and PaymentEvent (immutable log of every callback and status check, raw payload kept). Statuses: pending, pending_verification, paid, failed, expired, under_review, refunded, partially_refunded.
- [ ] **P2.3-02 Order and price snapshot** (BE). At checkout store line items: list price, each discount applied, total, member status, promotion IDs. Later price changes never alter old invoices. Depends: P2.0-09.
- [ ] **P2.3-03 Provider adapter** (BE). Interface: createCharge, verify, refund, parseWebhook. Implement the chosen provider in sandbox and a mock provider for tests. Done when: switching is an env setting.
- [ ] **P2.3-04 Create payment API** (BE). `POST /api/payments` returns the checkout link or KHQR data. Amount comes from the server snapshot, never from the client.
- [x] **P2.3-05 Checkout UI** (FE; built on mocks 2026-12-23, KHQR only, bank transfer comes with P2.3-08). Order summary with discounts and total, payment method choice, status page that polls, failure and retry, guest flow per D22.
- [ ] **P2.3-06 Callback and verification** (BE). Verify the signature, handle each provider reference once (idempotent), then confirm with the provider's status API before marking paid. Amount or currency mismatch goes to under_review. Done when: a replayed callback and a forged callback both change nothing.
- [ ] **P2.3-07 Pending payment expiry** (BE). Job expires unpaid payments after the hold time (D31), releases the seat, notifies the student.
- [ ] **P2.3-08 Manual bank transfer** (BOTH; frontend built on mocks 2026-12-23 with the proposed D22 defaults, backend pending). Student submits transfer reference and optional proof; status pending_verification; Finance approves or rejects with a reason. Done when: uploading proof alone never marks a payment paid.
- [ ] **P2.3-09 Invoices and receipts** (BE). Numbers per D23 from a locked sequence; PDF rendered on the server and stored in private file storage; emailed when paid; regenerate allowed, numbers never change.
- [x] **P2.3-10 Payment history UI** (FE). Student "My payments" with PDF downloads; admin and Finance views.
- [ ] **P2.3-11 Refunds** (BOTH; admin frontend built on mocks 2026-12-22). Finance creates a full or partial refund with a reason (D16). Provider refund API or manual mark; updates payment status, cancels the enrollment, frees the seat, issues a credit note, audited.
- [x] **P2.3-12 Finance portal** (FE; built on mocks 2026-12-22, list filters added 2026-12-24; the search box covers the payer). Payment list with filters (status, method, date, course, payer), detail with the event timeline, verification queue, refund action.
- [ ] **P2.3-13 Reconciliation** (BOTH; admin frontend built on mocks 2026-12-22). Compare our payments with the provider's settlement report (CSV upload if there is no API). List mismatches: missing at provider, missing here, amount differs. Finance resolves each with a note. Done when: seeded mismatches are all found.
- [ ] **P2.3-14 Finance reports** (BOTH; admin frontend built on mocks 2026-12-22). Revenue by day, course and method; pending; refunds; CSV export. Builds on Phase 1 T5.10.
- [ ] **P2.3-15 Payment security review** (BOTH). Webhook authentication, idempotency, no card data stored, secrets handling, rate limits, logs free of sensitive data. Run the `claude-security` skill; advisor reviews.

## P2.4 Four promotional options and group registration (Weeks 3 to 6)

PDF WBS P2.4. Depends: D17 to D21.

- [ ] **P2.4-01 Pricing engine** (BE). A pure function: items, user, promotions, date in; line items, discounts, total out. Highest eligible discount only; stacking only if the admin setting allows; one rounding rule; no database calls inside. Done when: a table of cases agreed with Finance runs as automated tests, and the advisor has reviewed it. **Build this first.**
- [ ] **P2.4-02 Promotion model** (BE). Type (early bird, 50% off, buy 1 get 1, group), active period, eligible courses or categories, percentage, limits. Admin-only CRUD with audit.
- [ ] **P2.4-03 Early bird** (BE). Date-limited percentage with a registration deadline (D20).
- [ ] **P2.4-04 50% off** (BE). Admin selects eligible courses and period (D19).
- [ ] **P2.4-05 Buy 1 Get 1** (BE). A qualifying paid course gives one eligible free course within the value limit (D18). The free enrollment is created with a zero-amount line.
- [ ] **P2.4-06 Group registration** (BOTH; admin frontend built on mocks 2026-12-22 for the admin list; organizer form at `/enroll/group` and paying for a group built on mocks 2026-12-23; backend open). Organizer enters N attendees for one batch; tier discount by N (D21); 20+ creates a quote request instead of a price; 2 to 19 pay straight away (D21). Done when: tiers at 2, 4, 5, 9, 10, 19 and 20 attendees give the agreed result.
- [x] **P2.4-07 Promotion admin UI** (FE; built on mocks 2026-12-22, checked in a browser 2026-12-24; discount codes added from the admin design). Also add the group registrations list, where an Admin can decline quote requests, here or in P2.4-06: it has a contract entry but no menu item yet. Create and edit promotions, eligible course picker, period, and a "what would a student pay" simulator for a sample cart.
- [ ] **P2.4-08 Checkout wiring** (BOTH; frontend built on mocks 2026-12-23, including the Buy 1 Get 1 free course; backend open; discount codes need a contract field). Checkout uses the engine, shows which discount applied and why others did not, stores the snapshot (P2.3-02).
- [ ] **P2.4-09 Discount test matrix** (BOTH + BIZ; runs against the mock pricing since 2026-12-23; the real engine and the Finance signature are open). Cases: member only, early bird only, 50% only, group only, member plus early bird (highest wins), stacking on, expired promotion, ineligible course, buy 1 get 1 with a member. Done when: every case passes automatically **and** Finance has signed the expected totals.
- [x] **P2.4-10 Public promotion display** (FE; built on mocks 2026-12-23). Badges on cards ("Early bird until ..."), price breakdown on course detail.

## P2.5 Attendance, certificates, QR verification, reports (Weeks 4 to 8)

PDF WBS P2.5 and PDF section 10. Depends: D25 to D28.

- [ ] **P2.5-01 Attendance API** (BE). Attendance per session and enrollment (present, absent, late, excused); only an assigned trainer, Coordinator or Admin; later edits are audited.
- [x] **P2.5-02 Trainer attendance UI** (FE; built on mocks 2026-12-22, checked in a browser 2026-12-24; also on the staff batch page 2026-12-23). Session roster, "mark all present", toggle, save. Must work well on a phone.
- [ ] **P2.5-03 Attendance reports** (BOTH; frontend built on mocks 2026-12-23). Attendance rate (attended sessions / scheduled sessions, PDF section 16) per student and per batch.
- [ ] **P2.5-04 Assessment results** (BOTH; admin frontend built on mocks 2026-12-22). Trainer enters pass or fail or a score per enrollment for batches that need an assessment.
- [ ] **P2.5-05 Completion rules** (BE). Per course: minimum attendance and assessment requirement (D26). Compute `eligible` per enrollment. Done when: boundary cases (exactly 80%, one session short) are tested.
- [ ] **P2.5-06 Certificate model** (BE). `CERT-2026-00001` from a locked yearly sequence; a separate random verification token (at least 128 bits, not derived from the number); status valid or revoked; issued by, issued at, revoked at and reason. Certificates are never deleted.
- [ ] **P2.5-07 Issue flow** (BOTH; admin frontend built on mocks 2026-12-22; "Issue all" for up to 100 people added 2026-12-23). Admin sees the eligible list and issues one or many after an explicit approval step (PDF risk: issuance approval); the student is emailed.
- [ ] **P2.5-08 Certificate PDF** (BE). Student name, course title and code, dates, issue date, signature, QR code (PDF section 10). Embed a Khmer-capable font; test with a Khmer name and a long English name.
- [ ] **P2.5-09 QR and verification API** (BE). The QR encodes `/verify/<token>`. Done when: three different phone QR readers open the right page from a printed certificate at normal size.
- [x] **P2.5-10 Public verification page** (FE; built on mocks 2026-12-23, checked in a browser 2026-12-24; the rate limit is backend work in P2.5-09). Enter a token or number; show the minimal fields from D28 and Valid or Revoked. Rate limit lookups and give the same answer for "not found" and "malformed".
- [ ] **P2.5-11 Revocation** (BOTH; admin frontend built on mocks 2026-12-22 for the admin side). Admin revokes with a reason; the verify page shows Revoked; audited. A re-issue gets a new number.
- [x] **P2.5-12 My certificates** (FE; built on mocks 2026-12-23, checked in a browser 2026-12-24). List, download PDF, copy verification link.
- [x] **P2.5-13 Admin certificates page** (FE; built on mocks 2026-12-22, checked in a browser 2026-12-24; status filter added 2026-12-23). List, search, filter by status, issue, revoke.
- [ ] **P2.5-14 Phase 2 reports** (BOTH; frontend built on mocks 2026-12-23). Enrollments by batch and status, attendance, subscriptions (active, new, expiring), revenue, discounts given by promotion, certificates issued and revoked. Count verification lookups for the later "verified" KPI.
- [ ] **P2.5-15 Audit log viewer** (BOTH; admin frontend built on mocks 2026-12-22; filters added 2026-12-23). Admin: who, what, when, filters by user, object and date. Read-only.
- [ ] **P2.5-16 System settings** (BOTH; admin frontend built on mocks 2026-12-22). Admin: stacking on or off, hold times, grace days, default completion values.

## P2.6 Hardening, release and UAT (Weeks 7 to 8)

- [ ] **P2.6-01 E2E tests** (BOTH; all listed flows run on sample data 2026-12-23; the sandbox run needs the backend). Playwright against the sandbox: pay, member discount, early bird, buy 1 get 1, group registration, refund, bank transfer verification, attendance to eligibility to issue to QR scan to revoke.
- [ ] **P2.6-02 Concurrency and replay tests** (BE). 50 simultaneous requests for one seat; replayed and out-of-order callbacks; duplicate job runs.
- [ ] **P2.6-03 Security and RBAC review** (BOTH; frontend role tests for every endpoint and a manual review done 2026-12-23; the `claude-security` scan ran 2026-12-24 on the frontend with 8 findings, all fixed; the backend is not scanned). `claude-security` scan of payments and certificates; permission tests for every role; direct-URL tests for invoices and certificates of other users.
- [ ] **P2.6-04 Money audit** (BOTH + BIZ). Finance reconciles a week of test transactions to the cent.
- [ ] **P2.6-05 UAT** (BOTH + BIZ). Product Owner, Finance, Coordinator and a trainer run the gate checklist on staging. Log, fix, retest.
- [ ] **P2.6-06 Go-live checklist** (BOTH + BIZ). Live provider credentials, a small real payment and a refund, Finance sign-off, rollback plan, feature flags on.
- [ ] **P2.6-07 Manuals and training** (BOTH; first drafts in `docs/guides/` and `docs/runbook.md` 2026-12-23; check on staging). Short guides for Finance, Coordinators and Trainers; update `docs/runbook.md` (payments down, failed callbacks, restore).
- [ ] **P2.6-08 Phase 2 sign-off** (BOTH + BIZ). Gate ticked, known issues listed. Milestone M2.

## Phase 2 cut list

If Phase 2 slips, cut in this order. The first items can be done by hand for a while.

1. Group registration automation (P2.4-06): Admin enters group attendees manually.
2. Buy 1 Get 1 (P2.4-05): the PDF lists it as Option 1, so cutting it needs Sponsor approval.
3. Reconciliation file import (P2.3-13): Finance compares a spreadsheet.
4. System settings UI (P2.5-16): settings live in environment variables.
5. Audit log viewer (P2.5-15): query the table directly. The log itself must still be written.

Never cut: server-side payment verification, the pricing engine tests, seat concurrency, certificate token security, revocation.

---

# PHASE 3: Online Learning (LMS)

**Goal.** A student can buy one video course or subscribe to a monthly learning pass, watch only the videos they are entitled to, resume where they stopped, pass quizzes and receive a certificate that verifies the same way as Phase 2 certificates.

**Acceptance gate (PDF).** Student can purchase one course or subscribe to a pass, view only eligible videos, resume progress and qualify for a certificate.

Phase 3 is done when all of these pass on staging, then on production:

- [ ] A student buys one online course, gets access for the configured period, watches, leaves and resumes at the right second on another device.
- [ ] A student with an active pass can open every pass-eligible course and no others; cancelling the pass ends access at period end; progress is kept.
- [ ] Every one of these is denied: no purchase, expired access, refunded purchase, a guessed lesson URL, an old signed video URL, another student's materials.
- [ ] A quiz is graded on the server; correct answers are never in the API response before submit.
- [ ] Completing a course makes the student eligible; a certificate is issued and its QR code verifies.
- [ ] A trainer builds and submits a course; an Admin publishes it.
- [ ] Video usage and storage are monitored against the plan limit with alerts.
- [ ] UAT with the Content Team and at least 5 pilot students is signed off (milestone M3).

## Phase 3 decisions

| ID | Question | Proposed default | Blocks |
|---|---|---|---|
| D33 | Video hosting provider (PDF risk mitigation: managed streaming, usage monitoring, plan limits) | A managed streaming service with signed playback URLs, direct upload and an encoding webhook. Test playback in Phnom Penh on mobile data and estimate monthly cost before choosing | P3.0-02, P3.1 |
| D34 | Course codes for self-paced courses (the code has a batch number, they have no batches) | One permanent batch `01` per year; a new content release gets the next BB | P3.1-01 |
| D35 | Do membership (10% off) and the learning pass combine? | Separate plans; a person can hold both; the 10% applies to pay-per-course prices, not the pass price | P3.2-03, P3.2-06 |
| D37 | Pay-per-course access duration, and what a repeat purchase does | Default 90 days per course, set per course; a repeat purchase extends from the later of now and the current expiry | P3.2-02 |
| D38 | Learning pass price (PDF: TBD) and which courses are pass-eligible | Management sets price; `passEligible` flag per course | P3.2-03 |
| D39 | Video protection level | Short-lived signed URLs, no download links, optional visible watermark with the student ID. True DRM is out of scope | P3.1-04, P3.3-06 |
| D40 | Quiz rules | Single choice, multiple choice, true or false. Pass mark per quiz, attempt limit, optional timer; correct answers shown after pass or after the last attempt | P3.4-01 |
| D41 | Completion criteria and certificate trigger | Per course: minimum watched percentage of each required lesson (proposal 90%) plus required quizzes passed. Auto-issue only if the course has `autoIssue` on; otherwise an Admin approves (consistent with Phase 2) | P3.4-05, P3.4-07 |
| D42 | Trainer publishing workflow | Trainer edits drafts of own courses and submits; Admin or Coordinator reviews and publishes | P3.5-01 |
| D43 | Online refund rule and video usage rights | Refund within 7 days if under 20% watched (proposal, Finance decides). Content Team confirms the Academy owns or licenses every video | P3.2-02, P3.0-05 |

## Phase 3 permissions (additions to Phase 2)

| Action | Student | Subscriber | Trainer | Coordinator | Finance | Admin |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| Buy an online course or learning pass | ✓ | ✓ | | | | |
| Watch entitled lessons, take quizzes, track own progress | ✓ | ✓ | | | | |
| Create and edit lessons, videos, quizzes for own courses (draft) | | | ✓ | ✓ | | ✓ |
| Publish or unpublish online courses | | | | ✓ | | ✓ |
| View any student's progress | | | R (own courses) | R | | R |
| Grant or revoke access manually | | | | | | ✓ |
| Set the price, access period and pass of an online course | | | | | | ✓ |
| Online course revenue reports | | | | | ✓ | ✓ |

## Weekly outline

| Week | Focus |
|---|---|
| 1 | P3.0 prep, hosting trial, schema, entitlement design |
| 2 to 3 | P3.1 course structure, video upload and signed playback; entitlement model |
| 3 to 4 | P3.2 purchase, pass, access rules; catalog and course pages |
| 4 to 6 | P3.3 player, progress, resume, materials; P3.4 quiz engine |
| 6 to 8 | Quiz UI, completion, certificate trigger; trainer tools |
| 8 to 10 | Analytics, usage monitor, E2E, security, UAT, go-live |

## P3.0 Preparation (Week 1)

- [ ] **P3.0-01 Entry gate** (BOTH). Phase 2 signed off (M2); D33 to D43 answered; pilot content delivered (P3.0-05). Do not build the player without real videos.
- [ ] **P3.0-02 Video host trial and cost model** (BE + BIZ). Upload a sample, test playback on mobile data in Phnom Penh, estimate monthly cost for N students watching H hours, set the plan-limit alert levels. Done when: a one-page cost estimate is in `docs/decisions/`.
- [ ] **P3.0-03 API contract v3** (BOTH). Courses with modules and lessons, playback tokens, entitlements, progress, quizzes.
- [ ] **P3.0-04 Schema v3** (BE). Module, Lesson, VideoAsset, Material, Entitlement, LessonProgress, Quiz, Question, Option, QuizAttempt, Answer, CourseCompletion. Back up first.
- [ ] **P3.0-05 Pilot content intake** (BIZ). At least one course with 5 or more recorded lessons, slides, quiz drafts, thumbnails and confirmed usage rights (D43).
- [x] **P3.0-06 Docs and flags** (FE). Update `CLAUDE.md` and `AGENT.md` for Phase 3: add `FEATURE_LMS`, add entitlements and quiz grading to the advisor-reviewed list.

### Screens of the online LMS design (D58, FE, on mocks)

Tick a screen when it is built on mocks. The P3 tasks named with it stay open until the backend is connected.

- [x] **P3.0-07a** Setup, LMS header and My learning (screen 1; P3.2-08)
- [x] **P3.0-07b** Video course library (screen 2; P3.1-08)
- [x] **P3.0-07c** Course page (screen 3; P3.1-08)
- [x] **P3.0-07d** Learning pass (screen 4; P3.2-07)
- [x] **P3.0-07e** Pay for a course and for the pass (screens 5 and 5b; P3.2-07)
- [x] **P3.0-07f** Lesson player, desktop and phone (screens 6 and 9; P3.3-01, 04, 05)
- [x] **P3.0-07g** Module quiz (screen 7; P3.4-04)
- [x] **P3.0-07h** Certificates (screen 8; P3.4-06)
- [x] **P3.0-07i** Studio sidebar, all courses and review (screen 10; P3.5-01)
- [x] **P3.0-07j** Trainer: edit a course (screen 11; P3.1-07, P3.4-03). Trainers write every question themselves: no "generate quiz" feature (user, 2026-12-25).
- [x] **P3.0-07k** Trainer: results (screen 12; P3.5-02, 03)
- [x] **P3.0-07l** Administrator: course access (screen 13; P3.2-09)

## P3.1 Course modules, video hosting and lesson management (Weeks 2 to 4)

PDF WBS P3.1.

- [ ] **P3.1-01 Online course type** (BE). Delivery mode `online_video` on the existing course; fields for access days, `passEligible`, `autoIssue`; code rule per D34.
- [ ] **P3.1-02 Modules and lessons** (BE). Course, ordered modules, ordered lessons (video, reading, quiz). Per-lesson published flag and a "free preview" flag.
- [ ] **P3.1-03 Video upload** (BE). Direct-to-provider signed upload; encoding webhook updates status (processing, ready, failed); store the provider video ID and duration. Video files never touch our server.
- [ ] **P3.1-04 Signed playback** (BE). An endpoint returns a short-lived playback token only if `canAccess` passes (P3.2-01). No permanent video URL appears in any API response or page source. Depends: D39.
- [ ] **P3.1-05 Materials** (BE). Attach slides and files to a lesson or course in private storage; downloads use signed URLs and an entitlement check.
- [ ] **P3.1-06 Publish rules** (BE). A course can publish only with at least one published lesson whose video is ready. Unpublishing never removes existing entitlements. Tests.
- [ ] **P3.1-07 Course builder UI** (FE). Module and lesson tree, reorder, add lesson, upload with progress and encoding status, attach materials, "preview as student". Built on mocks (2026-12-28), except captions and the real uploads, which need the video host and storage.
- [x] **P3.1-08 Online catalog and course page** (FE). Filter by online delivery; syllabus with durations; free-preview lessons; price, access period, buy and pass options. Built on mocks (checked against the code 2026-12-30).
- [ ] **P3.1-09 Integration** (BOTH). Upload a sample, play it through a signed token in three browsers and one phone, confirm the token expires.

## P3.2 Single-course and monthly-pass entitlements (Weeks 3 to 5)

PDF WBS P3.2. This is the core of Phase 3. Everything that serves protected content calls one access function.

- [ ] **P3.2-01 Entitlement model and `canAccess`** (BE). Entitlement: user, course, source (purchase, pass, grant, corporate), starts, expires, status, link to payment or subscription. One function `canAccess(user, course, at)` used by every video, material and quiz endpoint. Deny by default.
- [ ] **P3.2-02 Pay-per-course purchase** (BE). Reuse payments and the pricing engine; a verified payment creates the entitlement for the configured period (D37); refund or cancellation revokes it (D43).
- [ ] **P3.2-03 Monthly pass plan** (BE). A second plan type with its own price (D38). Access is computed from the active subscription and `passEligible`, not copied into entitlements, so new courses appear automatically and a cancelled pass loses access immediately at period end.
- [ ] **P3.2-04 Pass lifecycle** (BE). Reuse the membership state machine (P2.2-02): renewal, grace, expiry. Progress is kept after expiry and access resumes on renewal.
- [ ] **P3.2-05 Access test matrix** (BE). Cases: no purchase, purchased and active, purchased and expired, pass active, pass expired, pass cancelled within period, pass-eligible versus not, admin grant, refunded. Done when: every case passes and the advisor has reviewed it.
- [ ] **P3.2-06 Online pricing and promotions** (BOTH). Extend the pricing engine to online courses per D35; add rows to the P2.4-09 matrix. Checked 2026-12-30: the member price and the Administrator's price form work on mocks; early bird and 50% off promotions now lower online course prices too, with rows in the price matrix. Still open: discount codes at checkout for online courses, and the backend.
- [x] **P3.2-07 Purchase UI** (FE). "Buy this course" versus "Join the pass"; reuse checkout; success goes to "Start learning". Built on mocks (checked against the code 2026-12-30).
- [x] **P3.2-08 My learning** (FE). Courses the student can open with progress, expiry badges ("expires in 5 days"), pass status; locked courses show why. Built on mocks (2026-12-30); the badge shows for the last 7 days.
- [ ] **P3.2-09 Admin entitlements** (BOTH). Search a student, see all access, grant or revoke with a reason (audited), extend. Frontend done on mocks (2026-12-28); the backend part is open.
- [ ] **P3.2-10 Expiry reminders** (BE). Email 7 days and 1 day before a course or pass expires.

## P3.3 Student player, learning progress and materials (Weeks 4 to 7)

PDF WBS P3.3.

- [x] **P3.3-01 Player layout** (FE). Video area, lesson sidebar grouped by module, previous and next, mobile layout, speed control, keyboard access. Built on mocks (checked against the code 2026-12-30). New layout the same day, at the user's request: lesson list on the left, files on the right, "Go to next item"; the list opens the previous lesson.
- [ ] **P3.3-02 Player integration** (FE). Embed the provider player with the signed token; refresh the token before it expires; clear states for expired access, video not ready, network error.
- [ ] **P3.3-03 Progress API** (BE). Save position every 10 to 15 seconds and on pause; completed at the D41 threshold; idempotent; latest device wins.
- [x] **P3.3-04 Resume** (FE). "Continue lesson 4 at 3:12"; course progress bar; completed ticks. Built on mocks (checked against the code 2026-12-30).
- [x] **P3.3-05 Materials panel** (FE; built on mocks 2026-12-28). List and download per lesson; view PDFs in the page.
- [ ] **P3.3-06 Basic protection** (BOTH). Short token lifetime, optional watermark with the student ID, flag accounts used from many places at once for Admin review (D39).
- [x] **P3.3-07 Access-denied pages** (FE). Expired shows "Renew"; not purchased shows "Buy" or "Join the pass"; no information about lesson content leaks. Built on mocks (checked against the code 2026-12-30).
- [ ] **P3.3-08 Low bandwidth and phones** (FE). Automatic quality, usable on mobile data, tested on a mid-range Android phone.
- [ ] **P3.3-09 Integration tests** (BOTH). Resume across two devices; progress correct after seeking; access that expires mid-session stops at the next token refresh.

## P3.4 Quizzes, completion criteria and certificate triggers (Weeks 5 to 8)

PDF WBS P3.4. Depends: D40, D41.

- [ ] **P3.4-01 Quiz model** (BE). Quiz on a lesson, module or course end; questions (single choice, multiple choice, true or false); options with correct flags that are never sent before submit; explanation, points, pass mark, attempt limit, timer, shuffle.
- [ ] **P3.4-02 Attempt API** (BE). Start an attempt (server-side timer), save answers, submit, grade on the server, return feedback per D40. Done when: submitting after the timer, reading answers through the API and replaying an old attempt all fail.
- [x] **P3.4-03 Quiz builder** (FE). Question editor and preview for Admin, Coordinator and Trainer. Trainers write every question themselves: no "generate quiz" feature (user, 2026-12-25). Built on mocks (checked against the code 2026-12-30).
- [x] **P3.4-04 Quiz player** (FE). Question navigation, timer, autosave, submit confirmation, results page, retry. Built on mocks (2026-12-30), with a time limit per course (off by default) and a button for each question.
- [ ] **P3.4-05 Completion criteria** (BE). Per course: required lessons at the watched threshold and required quizzes passed (D41). Compute completion; a completed course stays completed once a certificate is issued, even if lessons are added later.
- [x] **P3.4-06 Completion UI** (FE). Progress toward completion and a checklist of what is missing. Built on mocks (checked against the code 2026-12-30).
- [ ] **P3.4-07 Certificate trigger** (BOTH). On completion create an eligible record; auto-issue or send to the Admin approval queue per D41, using the Phase 2 certificate service. Done when: finishing a seeded course produces a certificate whose QR verifies. Frontend done on mocks (2026-12-28); the backend part is open.
- [ ] **P3.4-08 Online certificate template** (BE + BIZ). Adapt the Phase 2 template: completion date, "online course", no venue. Academic Team approves. Template proposed on mocks (2026-12-28), on the page and as a sample PDF; the real PDF (backend), the signer (D27) and the approval are open.
- [ ] **P3.4-09 Quiz statistics** (BOTH). Attempts, average score, hardest questions per quiz (feeds P3.5-03). Frontend done on mocks (2026-12-30), with attempts and average score. Still open: the backend.

## P3.5 Trainer publishing, analytics and UAT (Weeks 6 to 10)

PDF WBS P3.5. Depends: D42.

- [ ] **P3.5-01 Publishing workflow** (BOTH). Trainer edits drafts of own courses and submits; reviewer approves or returns with comments; publish is Admin or Coordinator only; audited. Checked 2026-12-30: frontend done on mocks; unpublishing a course is missing.
- [x] **P3.5-02 Trainer dashboard** (FE). Own online courses: status, learners, completion rate, average quiz score. Built on mocks (2026-12-30).
- [ ] **P3.5-03 Course analytics** (BOTH). Per course: active learners, lessons completed, where learners stop (drop-off by lesson), quiz pass rate, average time to complete. Use the `dataviz` skill. Frontend done on mocks (2026-12-30), with the average time to finish. Still open: the backend.
- [ ] **P3.5-04 Student progress view** (BOTH). Admin, Coordinator and the course's trainer see one student's progress in a course. Checked 2026-12-30: not built.
- [ ] **P3.5-05 Usage and cost monitor** (BE). Minutes streamed and storage used against the plan limit; alert at 70% and 90% (PDF risk mitigation).
- [ ] **P3.5-06 Phase 3 reports** (BOTH). Learning engagement (active learners, lessons completed, assessment pass rates, PDF section 16) and online revenue split between single-course and pass. Checked 2026-12-30: not built.
- [ ] **P3.5-07 E2E tests** (BOTH). Buy, watch, resume, quiz, certificate, verify. Pass: subscribe, access eligible only, cancel, access ends. Expired access. Guessed URLs denied. Frontend part on mocks 2026-12-28 (`e2e/online-journey.spec.ts`); cancelling a pass and the real backend are open.
- [ ] **P3.5-08 Security review** (BOTH). Entitlement bypass tests: direct API calls, old signed URLs, other students' lessons and materials. Run `claude-security`; advisor reviews. Bypass tests against the mock API 2026-12-28 (`online-access.test.ts`); the scan, signed URLs and the backend are open.
- [ ] **P3.5-09 Performance and mobile check** (FE). Lighthouse on the player and course pages; low-bandwidth test; cost projection check. Accessibility and phone width checked 2026-12-28; Lighthouse, low bandwidth and cost need the video host.
- [ ] **P3.5-10 UAT** (BOTH + BIZ). Content Team and at least 5 pilot students; collect feedback, fix, retest.
- [ ] **P3.5-11 Guides and runbook** (BOTH). Content Team upload guide, trainer guide, support runbook ("video will not play", "student lost access"). First drafts 2026-12-28; check on staging.
- [ ] **P3.5-12 Go-live and sign-off** (BOTH + BIZ). Flags on, real purchase test, Finance check. Milestone M3.

## Phase 3 cut list

If Phase 3 slips, cut in this order:

1. Optional watermark and multi-device flagging (P3.3-06): keep short-lived tokens, which are the real protection.
2. Quiz builder polish (P3.4-03): create quizzes from a CSV or JSON import for now.
3. Per-lesson drop-off analytics (P3.5-03): keep the headline counts.
4. Trainer publishing workflow (P3.5-01): Admin and Coordinator publish all content for now.

Never cut: the access test matrix, signed playback, server-side quiz grading, usage monitoring.

---

# PHASE 4: Analytics and Optimization

**Goal.** Management sees trustworthy numbers, the system reminds and markets without manual work, companies can book seats for their staff, the Academy collects feedback and recommends next courses, and the whole platform is load-tested, recoverable, secured and handed over.

**Acceptance gate (PDF).** Management reports reconcile to transactions; automations run correctly; security, performance and restore tests pass.

Phase 4 is done when all of these pass on staging, then on production:

- [ ] Every KPI on the Management dashboard matches a hand-calculated value on a seeded dataset, and one real month's revenue equals the sum of Finance's verified payments.
- [ ] Management can open dashboards and exports and cannot change anything.
- [ ] Reminders send exactly once at the right time; unsubscribed people receive no marketing; a campaign respects its segment.
- [ ] A company books seats, assigns employees, receives one invoice, and sees its staff's attendance, progress and certificates.
- [ ] Feedback is collected after a batch or course and reported without exposing individual students to trainers.
- [ ] Recommendations and pathways work from rules, and prerequisites are enforced where configured.
- [ ] Load targets (D51) are met; a full restore drill on a clean server meets the recovery targets.
- [ ] Security testing is done, critical and high findings are fixed, and staff accounts use 2FA if approved (D52).
- [ ] Handover items in PDF section 17 are delivered and signed (milestone M4).

## Phase 4 decisions

| ID | Question | Proposed default | Blocks |
|---|---|---|---|
| D44 | Precise definition of each KPI in PDF section 16 (for example: are guest enrollments counted in "student growth"? is revenue net of refunds? how is "fill rate" measured across batches?) | Write `docs/kpi-definitions.md`; unique registered accounts for growth; confirmed enrollments only; revenue = verified payments minus refunds; Management signs it | P4.0-02, P4.1 |
| D45 | What Management can see and export | Aggregated dashboards and exports; student-level exports limited to Admin and Finance | P4.1-07, P4.1-09 |
| D46 | Reminder channels and marketing consent | Email only in Phase 4. Marketing requires opt-in and an unsubscribe link; transactional messages (receipts, class reminders) do not. Telegram or SMS only if approved with a named provider | P4.2 |
| D47 | Corporate Admin role (not in the PDF), company billing and quote handling | New role scoped to one company; invoice per company with payment terms Finance sets; 20+ seats by quote | P4.3 |
| D48 | Feedback design | One short survey per batch or course; 1 to 5 ratings and a comment; trainers see aggregates only when there are at least 5 responses | P4.3-08 |
| D49 | Pathways, prerequisites and recommendations | Admin-defined ordered pathways; prerequisites enforced only on courses flagged; recommendations from rules (next level, same category, popular), no machine learning | P4.4 |
| D50 | Approved integrations (the PDF puts unapproved third-party integrations out of scope) | Calendar files (`.ics`), signed outbound webhooks, accounting CSV export, privacy-friendly analytics. Anything else needs approval | P4.4-06 |
| D51 | Backup and load targets | Placeholders to confirm with the Sponsor: recovery point of 1 hour or better and recovery time of 4 hours or less; load targets from the Academy's expected launch campaigns | P4.5-01, P4.5-03 |
| D52 | Security scope | 2FA for Admin and Finance; staff session timeouts; external penetration test only if the Sponsor funds it | P4.5-05, P4.5-06 |
| D53 | Data retention and deletion | Retention periods and a request process written with IT and Management; guest data purge schedule; payment records kept per Finance's requirement | P4.5-07 |

## Weekly outline

| Week | Focus |
|---|---|
| 1 | P4.0 prep, KPI definitions, reporting layer |
| 2 to 3 | KPI queries and dashboards; consent and reminder engine |
| 3 to 5 | Management role and exports; campaigns; corporate model and booking |
| 5 to 6 | Corporate billing and dashboard; feedback; pathways and recommendations |
| 6 to 7 | Integrations; load tests and fixes; backup restore drill |
| 7 to 8 | Security hardening and testing, final regression, UAT, handover |

## P4.0 Preparation (Week 1)

- [ ] **P4.0-01 Entry gate** (BOTH). Phase 3 signed off (M3); D44 to D53 answered; realistic data to build against (seed a year of fake history so dashboards are not empty).
- [ ] **P4.0-02 KPI definitions** (BOTH + BIZ). Write `docs/kpi-definitions.md` for the 9 KPIs in PDF section 16: formula, source tables, inclusions and exclusions, refunds, time zone. Management signs it (D44). Done when: signed.
- [ ] **P4.0-03 API contract v4 and schema v4** (BOTH). Add: ReminderRule, MessageLog, ConsentRecord, Segment, Campaign, Company, CompanyMember, CompanyBooking, Survey, SurveyResponse, Pathway, PathwayStep, WebhookEndpoint, WebhookDelivery. Back up first.
- [ ] **P4.0-04 Reporting layer decision** (BE). Use database views or materialized views on a read replica if one exists by then (PostgreSQL is self-hosted, D14); no separate data warehouse. Done when: written in `docs/decisions/`.
- [ ] **P4.0-05 Docs and flags** (FE). Update `CLAUDE.md` and `AGENT.md` for Phase 4; add flags for reminders, campaigns, corporate portal.

## P4.1 Management KPI dashboards and export reports (Weeks 1 to 4)

PDF WBS P4.1.

- [ ] **P4.1-01 Reporting layer** (BE). One view per KPI group, read-only queries, `Asia/Phnom_Penh` day boundaries, daily refresh where materialized. `GET /api/reports/kpis` with date, category, course and batch filters.
- [ ] **P4.1-02 Enrollment KPIs** (BE). Student growth, enrollment volume, fill rate (confirmed seats / available seats).
- [ ] **P4.1-03 Delivery KPIs** (BE). Attendance rate (attended / scheduled sessions), course completion (eligible completions / enrolled students).
- [ ] **P4.1-04 Membership KPIs** (BE). Active memberships, renewals, expirations, churn.
- [ ] **P4.1-05 Revenue and engagement KPIs** (BE). Revenue from verified course, membership and online payments; learning engagement; certificates issued, verified and revoked.
- [ ] **P4.1-06 KPI tests** (BE). A seeded dataset with hand-calculated expected values for every KPI. Done when: all match to the cent or the unit.
- [ ] **P4.1-07 Management role** (BOTH). Read-only role per D45. Done when: automated tests prove no write endpoint is reachable and student-level data is blocked.
- [ ] **P4.1-08 Dashboard UI** (FE). KPI cards with period comparison, filters, trend and breakdown charts, drill-down to tables, loading and empty states. Use the `dataviz` skill.
- [ ] **P4.1-09 Exports** (BOTH). CSV and XLSX per report; large exports run as a job and arrive as an expiring download; every export is logged (who, what, when).
- [ ] **P4.1-10 Reconciliation proof** (BOTH). Automated test that dashboard revenue equals the sum of Finance payments for the same period, plus one manual check on a real month. This is a gate item.

## P4.2 Reminder and campaign automation (Weeks 2 to 5)

PDF WBS P4.2. Depends: D46.

- [ ] **P4.2-01 Consent and preferences** (BOTH). Per-user marketing opt-in with source and time, unsubscribe link with a signed token, preference page. Transactional versus marketing are separate categories.
- [ ] **P4.2-02 Reminder rules engine** (BE). A rule is a trigger, a timing and a template. Each send has a unique key so reruns never send twice. Runs in the queue; respects quiet hours in Phnom Penh.
- [ ] **P4.2-03 Standard reminders** (BE). Class tomorrow and 2 hours before, webinar link 1 hour before, payment pending, membership and access expiry (reuse P2.2-04 and P3.2-10), certificate ready, nudge after 14 days without learning activity.
- [ ] **P4.2-04 Template management** (BOTH). Admin edits email templates with variables, preview and test send; English and Khmer versions.
- [ ] **P4.2-05 Segments** (BE). Saved filters: past students of a category, members expiring, abandoned enrollments, inactive learners. Show the recipient count. Marketing segments exclude people who have not opted in.
- [ ] **P4.2-06 Campaigns** (BOTH). A campaign is a segment, a template and a schedule. Admin approval before send, test send, throttling, per-recipient send log, counts of sent, bounced and unsubscribed.
- [ ] **P4.2-07 Email deliverability** (BE). SPF, DKIM and DMARC set; bounce and complaint webhooks suppress addresses; daily send limit.
- [ ] **P4.2-08 Weekly management report** (BE). Scheduled KPI summary email to Management.
- [ ] **P4.2-09 Automation admin UI** (FE). Rules on or off, last run, failures, and a send log search that answers "why did this person get this email".
- [ ] **P4.2-10 Tests** (BE). Fake-clock tests: each reminder sends once, quiet hours hold, unsubscribe is respected, a failed send retries without duplicating.

## P4.3 Corporate and group portal, and feedback (Weeks 3 to 6)

PDF WBS P4.3. Depends: D47, D48.

- [ ] **P4.3-01 Company model** (BE). Company, CompanyMember, invitations; new role Corporate Admin scoped to one company (D47, needs sign-off).
- [ ] **P4.3-02 Company onboarding** (BOTH). Admin creates a company and invites its Corporate Admin, or approves a request form.
- [ ] **P4.3-03 Seat booking** (BOTH). Corporate Admin books N seats in a batch (reuse Phase 2 group registration), assigns employees by email, can reassign before the start.
- [ ] **P4.3-04 Quotes for large groups** (BOTH). The 20+ tier: company submits a request, Admin sends a quote with a price, company accepts, booking proceeds.
- [ ] **P4.3-05 Corporate billing** (BOTH). One invoice per company with payment terms (D47); statement of account; Finance sees each company's balance.
- [ ] **P4.3-06 Corporate online access** (BE). Bulk entitlements for online courses or pass seats with source `corporate`; unassign and reassign seats.
- [ ] **P4.3-07 Corporate dashboard** (FE). Bookings, attendees, attendance, online progress, certificates, invoices; sees only the company's own staff.
- [ ] **P4.3-08 Feedback model** (BE). A survey per batch or course with 1 to 5 ratings and a comment; sent after completion; one response per enrollment (D48).
- [ ] **P4.3-09 Feedback form** (FE). Short, mobile-first form opened from an emailed signed link; thank-you page.
- [ ] **P4.3-10 Feedback reports** (BOTH). Average ratings by course, batch and trainer; comment list for Admin and Coordinator; a trainer sees aggregates only with at least 5 responses.
- [ ] **P4.3-11 Tests** (BOTH). A Corporate Admin cannot see another company; a student cannot see survey authors; seat reassignment keeps history.

## P4.4 Learning pathways, recommendations and integrations (Weeks 5 to 7)

PDF WBS P4.4. Depends: D49, D50.

- [ ] **P4.4-01 Pathway model** (BE). Pathway with an ordered list of courses; progress computed from completions; Admin CRUD.
- [ ] **P4.4-02 Prerequisites** (BE). Enrollment checks required prior completion on courses flagged to enforce it; Admin can override with a reason.
- [ ] **P4.4-03 Pathway UI** (FE). Pathway pages, "my path" progress, next-step button, admin builder.
- [ ] **P4.4-04 Recommendation rules** (BE). Next level in the same category (101 to 201), popular in the category, excludes what the student already took; uses only the student's own history. `GET /api/me/recommendations`.
- [ ] **P4.4-05 Recommendation UI** (FE). "Recommended for you" on the account home, after completion and on course pages.
- [ ] **P4.4-06 Integration inventory** (BIZ + BOTH). Confirm the approved list from D50 and the owner of each.
- [ ] **P4.4-07 Calendar files** (BOTH). "Add to calendar" with `.ics` for batches and sessions.
- [ ] **P4.4-08 Outbound webhooks** (BE). Signed events (enrollment created, payment paid, certificate issued) with retries and a delivery log, only if an approved integration needs them.
- [ ] **P4.4-09 Accounting export** (BE). CSV in the format Finance agrees, including receipt numbers. It supports bookkeeping; it does not replace the ledger (PDF: out of scope).
- [ ] **P4.4-10 Analytics tracking** (FE). Privacy-friendly analytics with a consent banner; events for enrollment started and completed.
- [ ] **P4.4-11 Integration tests** (BOTH).

## P4.5 Load, backup and restore, security and final UAT (Weeks 6 to 8)

PDF WBS P4.5. Depends: D51, D52, D53.

- [ ] **P4.5-01 Load test plan** (BOTH). Scenarios: catalog browsing, enrollment burst, payment callbacks, video token issuance, heavy dashboard queries. Run on a staging copy with realistic data volume. Targets from D51.
- [ ] **P4.5-02 Performance fixes** (BOTH). Indexes, public page caching, N+1 queries, pagination; retest and record results.
- [ ] **P4.5-03 Backup and restore drill** (BE). Automated database backups with point-in-time recovery, file storage versioning; restore everything onto a clean server and time it against D51. Repeat before handover.
- [ ] **P4.5-04 Disaster recovery runbook** (BOTH). Server down, database down, payment provider down, video provider down, who to call, how to roll back.
- [ ] **P4.5-05 Security hardening** (BOTH). 2FA for staff (D52), password policy, admin session timeouts, security headers and a content security policy, rate limits, audit log coverage check, dependency scanning, secret rotation, least-privilege database users.
- [ ] **P4.5-06 Security testing** (BOTH). Full `claude-security` scan; a permission and direct-URL test matrix across all roles; the OWASP Top 10 checklist. Fix critical and high findings before sign-off.
- [ ] **P4.5-07 Privacy and retention** (BOTH + BIZ). Implement D53: retention jobs, a process for student data access and deletion requests, consent records, a published privacy notice.
- [ ] **P4.5-08 Monitoring** (BE). Uptime, error tracking, log retention, alerts for payment failure spikes, failed jobs, disk, certificate expiry and video usage.
- [ ] **P4.5-09 Final regression** (BOTH). Full Playwright suite for all phases on staging; cross-browser and accessibility pass.
- [ ] **P4.5-10 Final UAT** (BOTH + BIZ). Sponsor and Product Owner run a scripted scenario for each role. Log, fix, retest.
- [ ] **P4.5-11 Handover pack** (BOTH). PDF section 17: production website and administrator credentials transferred securely (a password manager, never chat or email), source repository, database schema and diagram, deployment and backup and restore documentation, user manuals, test results, known issues, acceptance evidence, support ownership.
- [ ] **P4.5-12 Training sessions** (BOTH + BIZ). Administrators, Coordinators, Trainers and Finance, with the manuals.
- [ ] **P4.5-13 Sign-off** (BOTH + BIZ). Approval table from the PDF (Project Sponsor, Project Leader, Product Owner). Milestone M4.

## Phase 4 cut list

If Phase 4 slips, cut in this order:

1. Analytics tracking and outbound webhooks (P4.4-08, P4.4-10): only if no approved integration needs them.
2. Recommendations beyond "next level" (P4.4-04).
3. Campaign tooling (P4.2-05, P4.2-06): keep the standard reminders, which Students and Finance rely on.
4. Quote workflow automation (P4.3-04): Admin handles quotes by email.

Never cut: KPI reconciliation, the restore drill, security testing, consent and unsubscribe, the handover pack.

---

# Risks for Phases 2 to 4

Risks from PDF section 14 come first, then the ones this plan adds.

| Risk | Impact | Mitigation |
|---|---|---|
| Payment-provider onboarding delay (PDF) | High | Apply in Phase 1; support manual verified bank transfer meanwhile (P2.3-08) |
| Incomplete course and trainer content (PDF) | High | Pilot content delivered before Phase 3 starts (P3.0-05) |
| Discount-rule ambiguity (PDF) | High | D17 to D21 answered and Finance-signed matrix (P2.4-09) before the pricing engine ships |
| Video hosting and bandwidth cost (PDF) | Medium | Cost model, plan limits, alerts (P3.0-02, P3.5-05) |
| Student privacy and account linking (PDF) | High | OTP linking (Phase 1), minimal verification fields (D28), retention policy (D53) |
| Certificate fraud (PDF) | High | Random token, issuance approval, revocation, audit trail (P2.5) |
| Intern and team capacity constraints (PDF) | Medium | Cut lists per phase; protect testing and security time |
| Wrong money totals | High | Integer cents, one pricing function, table-driven tests, Finance sign-off, money audit |
| Access bypass in the LMS | High | One `canAccess` function, deny by default, signed short-lived URLs, bypass tests |
| Duplicate or lost payment callbacks | High | Idempotency, server-side verification, reconciliation |
| Last-seat double booking | Medium | Database-level seat check and concurrency test |
| Email deliverability and spam complaints | Medium | SPF, DKIM, DMARC, consent, suppression lists |
| Restore never tested | High | Test restore in P2.0-03 and again in P4.5-03 |
| Scope added without approval | Medium | Change control: log request, impact on scope, time and cost, Sponsor decision, revised baseline (PDF section 13) |
| Two-developer bus factor | Medium | Contract and decisions in the repo, runbooks, handover pack |

# Out of scope for all phases

From the PDF: native Android and iOS apps in the initial delivery, full HR and payroll for trainers, replacing the accounting ledger, a live video conferencing platform built from scratch, unapproved third-party integrations.

This plan also does not build: forums or comments, live classes, machine-learning recommendations, video DRM, multi-currency, loyalty points. Add any of these only through change control.

