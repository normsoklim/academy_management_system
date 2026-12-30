# D59 Five missing parts of the online courses

- Date: 2026-12-30
- Status: accepted for building on mocks; the rules marked (proposed) wait for the business and the backend
- Decided by: Saifudine (what to build), proposed rules by the frontend

## Question

D58 allowed only the 14 screens of the design canvas. Five things that staff and students need are not on it: taking a course offline, making a new course, the progress of one student, Phase 3 reports, and discount codes when paying for an online course. Do we build them now, and by which rules?

## Decision

Build all five on mocks, behind `NEXT_PUBLIC_FEATURE_LMS`.

**Unpublish and publish again**

- Trainer Management and the Administrator (`online.review`), with a reason that goes to the audit log.
- `availability` of a course is `new` (never published), `published` or `unpublished`. It is apart from `state`, which says what the draft is doing.
- An unpublished course cannot be found or bought. Nobody loses access: a purchase or a gift opens it to its end, and a pass still opens it for a student who had started it, also with a pass bought later (proposed). Started means a watched part or a quiz try, not only owning it. It no longer counts in what the pass offers.
- An order made before can still be paid until its last day (proposed).
- Approving a change to an unpublished course does not publish it again (proposed). Approving a `new` course publishes it.

**New course**

- Administrator only, because it sets the price (`online.sale`) (proposed).
- The code follows D1 and is made by the server: the next free batch number of that category and year, over scheduled and online courses together, so a code is never used twice (proposed answer to D34).
- It starts with one module and an empty final quiz, and goes through the normal review. It needs at least one lesson.
- The first lesson of the first approved version is the free preview, and stays so.

**Progress of one student**

- `online.edit`: a trainer for their own courses, Trainer Management and the Administrator.
- Shows the name and student ID, steps done, watched share, quiz tries and scores. Never contact details, payments, or the answers a student gave.

**Reports**

- Learning activity is a view of Reports (`academy.manage`).
- Income from single courses compared with the pass is a part of the Finance report (`finance.view`), so the Accountant sees it too.

**Discount codes**

- For single online courses only, never for the learning pass (proposed).
- Scope `all` covers every online course; `ai`, `law` and `bus_hr` by category; `webinars` none.
- A code never combines with another discount, also with stacking on. The largest one applies; on a tie the code is not used.
- The server decides. An order holds one use of the code until it is paid or closed, so `maxUses` cannot be passed. `usedCount` shows only paid uses.
- A code cannot be changed once a payment was started. A bank transfer that waits for its check locks it too.
- A held code that ended, or is no longer the largest discount, is dropped when the student opens the pay page of the course again. A pay link that is already open keeps the price it shows until the last day of the order, 48 hours, as with a promotion (proposed).
- A closed order whose late payment Finance still checks keeps its use of the code.

## Consequences

- The contract entries are drafts until the backend agrees them.
- Open for the business: may one student use a code more than once? There is no such rule today, so it is allowed.
