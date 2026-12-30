import { delay, http, HttpResponse, type RequestHandler } from "msw";

import type { Mismatch, ReconciliationDetail } from "@/features/admin/finance/api";
import { compareWithProvider, parseProviderCsv } from "@/features/admin/finance/compare";
import { buildFinanceReport, parseFinanceFilters } from "@/features/admin/finance/report";
import { resolveSchema, uploadSchema } from "@/features/admin/finance/schema";

import { paymentsStore } from "./payments";
import {
  fieldErrors,
  mockStore,
  pageOf,
  person,
  problem,
  recordAudit,
  requirePermission,
} from "./store";

const seed: ReconciliationDetail[] = [
  {
    reconciliation: {
      id: "rec-000001",
      from: "2026-11-01",
      to: "2026-11-30",
      fileName: "bakong-2026-11.csv",
      uploadedAt: "2026-12-02T02:15:00.000Z",
      uploadedBy: { id: "usr-finance-seed", name: "Ms. CHEA Sotheary" },
      matchedCount: 6,
      mismatchCount: 2,
      openCount: 1,
      providerTotalCents: 27500,
      ourTotalCents: 24000,
    },
    mismatches: [
      {
        id: "mis-000001",
        kind: "missing_here",
        paymentId: null,
        providerReference: "BKG-SAMPLE-0091",
        ourAmountCents: null,
        providerAmountCents: 2500,
        occurredAt: "2026-11-18T00:00:00+07:00",
        note: null,
        resolvedAt: null,
        resolvedBy: null,
      },
      {
        id: "mis-000002",
        kind: "missing_here",
        paymentId: null,
        providerReference: "BKG-SAMPLE-0064",
        ourAmountCents: null,
        providerAmountCents: 1000,
        occurredAt: "2026-11-09T00:00:00+07:00",
        note: "Test transfer by the provider, returned the same day.",
        resolvedAt: "2026-12-02T03:00:00.000Z",
        resolvedBy: { id: "usr-finance-seed", name: "Ms. CHEA Sotheary" },
      },
    ],
  },
];

const store = mockStore("reconciliations", seed);
const URL_BASE = "/api/v1/reconciliations";

const openFirst = (mismatches: Mismatch[]) =>
  [...mismatches].sort((a, b) => Number(!!a.resolvedAt) - Number(!!b.resolvedAt));

export const financeHandlers: RequestHandler[] = [
  http.get(URL_BASE, async ({ request, cookies }) => {
    await delay(300);
    const me = await requirePermission(cookies, "finance.view");
    if (me instanceof Response) return me;
    const all = (await store.read())
      .map((r) => r.reconciliation)
      .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
    const { items, ...page } = pageOf(all, new URL(request.url).searchParams);
    return HttpResponse.json({ reconciliations: items, ...page });
  }),

  http.post(URL_BASE, async ({ request, cookies }) => {
    const me = await requirePermission(cookies, "finance.manage");
    if (me instanceof Response) return me;
    const form = await request.formData().catch(() => new FormData());
    const parsed = uploadSchema.safeParse(Object.fromEntries(form));
    if (!parsed.success) {
      return fieldErrors(
        Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])),
      );
    }
    const { file, from, to } = parsed.data;
    const csv = parseProviderCsv(await file.text());
    if ("badRow" in csv) return problem(400, "csv_invalid", { row: csv.badRow });

    const { found, ...totals } = compareWithProvider(
      await paymentsStore.read(),
      csv.rows,
      from,
      to,
    );
    const all = await store.read();
    const id = `rec-${String(all.length + 1).padStart(6, "0")}`;
    const mismatches: Mismatch[] = found.map((m, i) => ({
      ...m,
      id: `${id}-${i + 1}`,
      note: null,
      resolvedAt: null,
      resolvedBy: null,
    }));
    const detail: ReconciliationDetail = {
      reconciliation: {
        id,
        from,
        to,
        fileName: file.name,
        uploadedAt: new Date().toISOString(),
        uploadedBy: person(me),
        mismatchCount: mismatches.length,
        openCount: mismatches.length,
        ...totals,
      },
      mismatches,
    };
    await store.write([detail, ...all]);
    await recordAudit(me, {
      action: "reconciliation_uploaded",
      objectType: "reconciliation",
      objectId: id,
      changes: [{ field: "mismatchCount", from: null, to: mismatches.length }],
    });
    return HttpResponse.json(detail, { status: 201 });
  }),

  http.get<{ id: string }>(`${URL_BASE}/:id`, async ({ params, cookies }) => {
    await delay(300);
    const me = await requirePermission(cookies, "finance.view");
    if (me instanceof Response) return me;
    const found = (await store.read()).find((r) => r.reconciliation.id === params.id);
    if (!found) return problem(404, "reconciliation_not_found");
    return HttpResponse.json({ ...found, mismatches: openFirst(found.mismatches) });
  }),

  http.post<{ id: string; mismatchId: string }>(
    `${URL_BASE}/:id/mismatches/:mismatchId/resolve`,
    async ({ request, params, cookies }) => {
      const me = await requirePermission(cookies, "finance.manage");
      if (me instanceof Response) return me;
      const parsed = resolveSchema.safeParse(await request.json().catch(() => ({})));
      if (!parsed.success) return fieldErrors({ note: parsed.error.issues[0].message });
      const all = await store.read();
      const found = all.find((r) => r.reconciliation.id === params.id);
      const mismatch = found?.mismatches.find((m) => m.id === params.mismatchId);
      if (!found || !mismatch) return problem(404, "mismatch_not_found");
      if (mismatch.resolvedAt) return problem(409, "already_resolved");
      Object.assign(mismatch, {
        note: parsed.data.note,
        resolvedAt: new Date().toISOString(),
        resolvedBy: person(me),
      });
      found.reconciliation.openCount -= 1;
      await store.write(all);
      await recordAudit(me, {
        action: "mismatch_resolved",
        objectType: "reconciliation",
        objectId: params.id,
        changes: [{ field: `mismatch ${mismatch.id}`, from: "open", to: "resolved" }],
        reason: parsed.data.note,
      });
      return HttpResponse.json({ mismatch });
    },
  ),

  http.get("/api/v1/reports/finance", async ({ request, cookies }) => {
    await delay(300);
    const me = await requirePermission(cookies, "finance.view");
    if (me instanceof Response) return me;
    const filters = parseFinanceFilters(new URL(request.url).searchParams);
    return HttpResponse.json(buildFinanceReport(await paymentsStore.read(), filters));
  }),
];
