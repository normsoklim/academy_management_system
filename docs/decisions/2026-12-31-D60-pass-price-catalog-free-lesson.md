# D60 Learning pass price, live catalog and free lesson

- Date: 2026-12-31
- Status: accepted for building on mocks; the rules marked (proposed) wait for the business and the backend
- Decided by: Saifudine (what to build), proposed rules by the frontend

## Question

The learning pass had a fixed price that no screen could change. The public catalog did not follow new, unpublished or repriced online courses. The free preview was always the first lesson. By which rules do staff change these?

## Decision

Build all three on mocks, behind `NEXT_PUBLIC_FEATURE_LMS`.

**Learning pass price**

- The Administrator sets it in Settings, Pricing (`online.sale`), like the membership price: an amount and the day it starts, today or later. A price for a date that already has one replaces it.
- Paid months never change. The next month costs the price of the day the student orders it, as for the membership (proposed).
- An order that nobody started to pay gets today's price when the student opens the pay page again. A pay link that is already open keeps its price until its last day, as in D59.
- While no price has started, the pass is not on sale.

**Public catalog**

- The API decides which online courses are on offer, how many match and in what order. The page shows that answer. Filter and sort use the normal price, not the price after a discount.
- `createdAt` of an online course is the day it was made (proposed).

**Free lesson**

- Replaces the rule in D59 that the first lesson stays the free preview.
- Whoever may edit the course chooses it. It is part of the draft, so it goes through the review and the reviewer sees the change.
- There is always one. The lesson that is free cannot be removed until another one is chosen. A new course without a choice opens its first lesson at the first approval.

## Consequences

- The contract entries are drafts until the backend agrees them.
- Settings needs the `SYSTEM` flag too, so turn it on together with `LMS`.
