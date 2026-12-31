# D62 Staff write the course page text

- Date: 2026-12-31
- Status: accepted for building on mocks; the API fields wait for the backend
- Decided by: Saifudine (staff edit the text, with a preview), details by the frontend

## Question

The course pages (D61) show objectives, skills, modules and an agenda from sample text in the code. Who writes the real text, and when does it show?

## Decision

- The text is part of the course: four lists in `AdminCourse` and `CourseInput` (`docs/api-contract.md`). It replaces the sample text of D61 as soon as the API sends it, also when a list is empty.
- The roles of D4 stay: Trainer Management writes drafts, the Administrator publishes. Changes by the Administrator to a published course show at once, like the title and the price.
- Every list may be empty; an empty one is hidden. A course can be published without text, and the confirmation says which parts are empty.
- The text belongs to one batch. A new batch gets a copy, and later changes do not reach the other batches.
- Webinars have an agenda, other courses have modules. Changing the delivery mode and saving removes the other one; the form says so.
- The preview shows changes that are not saved yet. Plain text only.
- The line "you agree to the Terms" is built on the forms behind `NEXT_PUBLIC_FEATURE_POLICIES`, off. It stays off until the policy text is approved, D15 and D16 are decided, and the API records which version a person accepted.

## Consequences

- Backend: the four lists; `updatedAt` in the update request, with `409 course_changed` when somebody else saved in between; old and new text in the audit log; `termsVersion` with registration, enrollment, group and checkout requests, stored with the time.
- Before the flag goes on, decide where the line belongs for the ways without a form: "Continue with Google" on the register page, and a discount code that makes an online course free.
- Left out: text shared by all batches, version history, rich text.
