# Phase 2 open decisions (D15 to D32, D36, D54, D55)

- Date: 2026-12-22
- Status: proposed
- Decided by: nobody yet, except the Bakong KHQR part of D54 (`2026-12-22-D54-bakong-khqr.md`)

## Question

Phase 2 needs business answers before launch (P2.0-02). Who owns each one, and what do we use until then?

## Decision

The frontend mocks use the proposed defaults in "Phase 2 decisions" in `PLAN-PHASES-2-4.md`. They are not agreed. When one is answered, give it its own file here and remove its row.

| ID | Question | Owner (proposed) | Answer by |
|---|---|---|---|
| D54 | Payment provider and methods (PDF: KHQR-supported provider, bank transfer, card gateway) | Sponsor, Finance | not set |
| D55 | Membership price `$X`/month and billing style | Management | not set |
| D15 | Membership rules: grace period, cancel (access until period end?), refund on cancel | Management, Finance | not set |
| D16 | Refund policy: window, full or partial, to which method, batch cancelled by the Academy | Finance | not set |
| D17 | Discount precedence (PDF: highest eligible discount only; stacking needs an admin setting). Does the 10% member discount compete with promotions? | Finance | not set |
| D18 | Buy 1 Get 1: value limit, who picks the free course, what happens if the paid course is refunded | Finance | not set |
| D19 | 50% off: price floor, whether member 10% applies on top | Finance | not set |
| D20 | Early bird: percentage and what the deadline is measured against | Finance | not set |
| D21 | Group registration: tiers (suggested 2 to 4: 5%, 5 to 9: 10%, 10 to 19: 15%, 20+: quote), who pays, how attendees are collected. Approval is settled: `2026-12-23-D21-groups-pay-straight-away.md` | Finance, Coordinator | not set |
| D22 | Can a guest pay without an account? Bank transfer flow details | Finance | not set |
| D23 | Invoice and receipt format and numbering | Finance | not set |
| D24 | Currency | Finance | not set |
| D25 | Attendance method | Academic Team | not set |
| D26 | Certificate completion rules | Academic Team | not set |
| D27 | Certificate template, signer, language | Academic Team | not set |
| D28 | What public verification shows, and lookup by number | Academic Team | not set |
| D29 | Phase 2 permissions | Sponsor | not set |
| D30 | Trainer data visibility in rosters | Coordinator | not set |
| D31 | Seat hold for unpaid enrollments | Finance, Coordinator | not set |
| D32 | Job queue | Backend | not set |
| D36 | What happens to Phase 1 enrollments in paid courses (they were taken with no payment) | Finance | not set |

## Reason

Frontend work can go on without the answers, because the API returns prices, discounts, seats and eligibility and the frontend only shows them.

## Consequences

- No real payment, membership or certificate goes live on a proposed default.
- Set the "Answer by" dates at the decision workshop (P2.0-02), which has not been held.
