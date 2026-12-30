# D56 Start the Phase 2 frontend before Phase 1 sign-off

- Date: 2026-12-22
- Status: accepted
- Decided by: Saifudine

## Question

The plan says not to start a phase before the previous one has passed its acceptance gate. Phase 1 still waits for the backend, staging and user testing. Do we wait?

## Decision

Start the Phase 2 frontend now, on mocks, behind feature flags that are off by default.

## Reason

The remaining Phase 1 work depends on the backend and the server, so waiting would leave the frontend idle.

## Consequences

- P2.0-01 (entry gate) stays open. Nothing from Phase 2 goes live before Phase 1 is signed off and the gate has passed.
- Staging and production keep every Phase 2 flag off until launch.
- Phase 2 contract entries are drafts until the backend agrees them, so some screens may need rework.
