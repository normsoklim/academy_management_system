# D58 Start the Phase 3 frontend on mocks

- Date: 2026-12-25
- Status: accepted
- Decided by: Saifudine

## Question

Phase 3 has an entry gate (P3.0-01): Phase 2 signed off, D33 to D43 answered and pilot videos delivered. None of it is done, but there is now a full design for the online LMS. Do we wait?

## Decision

Build the 14 screens of the design canvas "A&A Academy online LMS" now, on mocks, behind `NEXT_PUBLIC_FEATURE_LMS`, which is off by default. Student screens come first, then trainer and admin. Where a rule is still open, use the proposed default from the Phase 3 decision table.

## Reason

The same as D56: the rest of the work waits for the backend and the business, and the frontend would stand idle.

## Consequences

- P3.0-01 stays open. Nothing from Phase 3 goes live before the gate has passed.
- D33 to D43 are not answered by this. A changed answer can mean rework.
- The player is built with a sample, without real videos. It must be tested again with the pilot videos and the chosen video host.
- The Phase 3 contract entries are drafts until the backend agrees them.
- The canvas is the visual reference for these screens, including its own header, colors and no footer. The rest of the site keeps its look.
