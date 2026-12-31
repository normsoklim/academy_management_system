# D63 Start Phase 4 with the KPI dashboard, on mocks

- Date: 2026-12-31
- Status: accepted for building on mocks; the rules marked (proposed) wait for the business and the backend
- Decided by: Saifudine (build it, Administrator only), details by the frontend

## Question

Phase 4 was closed until Phases 1 to 3 are signed off. The rest of the work waits for the backend and the business. Is there a part of Phase 4 we can build now?

## Decision

- Build P4.1, the KPI dashboard, at `/admin/kpis` behind `NEXT_PUBLIC_FEATURE_KPI`, off by default. The rest of Phase 4 stays closed.
- It is read-only and for the Administrator (`kpi.view`). The project plan names a Management role that D57 does not have. Whether to add it is for the business.
- It shows the nine KPIs of section 16 of the project plan. Every number comes from an existing report, so the dashboard and the report always agree. A KPI whose feature is off is not shown.
- The chosen dates are compared with the same number of days right before them. Counts and money change in percent, rates in points.
- Fill rate and active members have no comparison, because the dates do not decide them.
- Revenue is confirmed payments minus refunds (proposed).
- Completion is the share of enrollments, in batches with a certificate that ended in the period and that staff marked completed, that met the completion rules (proposed). Missing attendance or results count as not completed. A batch that ended is left out until staff mark it completed.
- Online courses are not part of completion. Finished online courses are listed under learning.

## Consequences

- Backend: `completedBatchEnrollments` and `eligibleEnrollments` in the certificates report, and the permission `kpi.view`.
- There is no churn percent. The memberships report knows only the current state: renewing after a cancellation clears it. The backend would have to count from history and return the members at the start of the period.
- Left out: a category filter (memberships have no category), charts (they are in the reports), sending the KPIs by email.
