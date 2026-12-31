import { delay, http, HttpResponse, type RequestHandler } from "msw";

import type { PlanResponse, SettingsResponse } from "@/features/admin/settings/api";
import { phnomPenhDay, planPriceSchema, settingsSchema } from "@/features/admin/settings/schema";
import type { PublicPlan } from "@/features/membership/api";
import { AUDIT_OBJECT_TYPES, type AuditEntry } from "@/lib/api/phase2";

import {
  auditStore,
  fieldErrors,
  mockStore,
  pageOf,
  person,
  recordAudit,
  requirePermission,
} from "./store";
import { sessionExpired, unauthorized, wantsStaffList } from "../session";

const SETTINGS_SEED: SettingsResponse = {
  settings: {
    academy: {
      name: "Ann & Associates Academy",
      email: "academy@example.com",
      phone: "012-000-111",
      timeZone: "Indochina Time (ICT, UTC+7)",
      address: "No. 12, Street 000, Sangkat Sample, Phnom Penh, Cambodia",
      openingHours: "Monday to Friday, 9:00 AM to 5:00 PM",
      languages: "English, Khmer",
    },
    memberPercent: 10,
    earlyBirdPercent: 20,
    earlyBirdDays: 14,
    groupTiers: [
      { min: 2, max: 4, percent: 5 },
      { min: 5, max: 9, percent: 10 },
      { min: 10, max: 19, percent: 15 },
      { min: 20, max: null, percent: null },
    ],
    notifications: {
      registrationReceived: true,
      seatConfirmed: true,
      proofRejected: true,
      batchReminder: true,
      newRegistration: true,
      newProof: true,
    },
    discountStacking: false,
    khqrHoldMinutes: 30,
    transferHoldHours: 48,
    membershipGraceDays: 3,
    defaultCompletionRules: { minAttendance: 80, assessment: "none", passMark: null },
  },
  updatedAt: null,
  updatedBy: null,
};

const ADMIN = { id: "usr-2026-00001", name: "SOK Malis" };
const PLAN_SEED: PlanResponse["plan"] = {
  name: "A&A Membership",
  interval: "month",
  prices: [
    { priceCents: 1800, effectiveFrom: "2027-02-01", createdBy: ADMIN },
    { priceCents: 1500, effectiveFrom: "2026-10-01", createdBy: ADMIN },
    { priceCents: 1200, effectiveFrom: "2026-03-01", createdBy: ADMIN },
  ],
};

const settingsStore = mockStore("system-settings", SETTINGS_SEED);
const planStore = mockStore("membership-plan", PLAN_SEED);
const passStore = mockStore<PlanResponse["plan"]>("learning-pass-plan", {
  name: "Learning pass",
  interval: "month",
  prices: [{ priceCents: 1200, effectiveFrom: "2026-03-01", createdBy: ADMIN }],
});

/** For the pricing mocks, so what is saved here is what they charge. */
export const readSettings = async () => (await settingsStore.read()).settings;

/** The newest price that has started. */
const priceToday = ({ prices }: PlanResponse["plan"]) =>
  prices
    .filter((p) => p.effectiveFrom <= phnomPenhDay())
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];

/** What a month of the learning pass costs today; null before the first price starts. */
export const passPriceCents = async () => priceToday(await passStore.read())?.priceCents ?? null;

/** The plan as the public sees it today; null before the first price starts. */
export async function publicPlan(): Promise<PublicPlan | null> {
  const [plan, settings] = await Promise.all([planStore.read(), readSettings()]);
  const price = priceToday(plan);
  if (!price) return null;
  return {
    name: plan.name,
    priceCents: price.priceCents,
    currency: "USD",
    interval: "month",
    discountPercent: settings.memberPercent,
  };
}

const errorsOf = (issues: { path: PropertyKey[]; message: string }[]) => {
  const errors: Record<string, string> = {};
  for (const issue of issues) errors[String(issue.path.at(-1) ?? "form")] ??= issue.message;
  return fieldErrors(errors);
};

// The contract bars secrets and contact details from `changes`, whoever wrote the entry.
const PRIVATE_FIELD = /password|token|secret|e-?mail|phone|address/i;

function matches(entry: AuditEntry, params: URLSearchParams) {
  const actorId = params.get("actorId");
  const type = params.get("objectType");
  const objectId = params.get("objectId");
  const day = phnomPenhDay(entry.at);
  const bound = (key: string) => {
    const value = params.get(key) ?? "";
    return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
  };
  const from = bound("from");
  const to = bound("to");
  return (
    (!actorId || entry.actor?.id === actorId) &&
    (!AUDIT_OBJECT_TYPES.some((t) => t === type) || entry.objectType === type) &&
    (!objectId || entry.objectId === objectId) &&
    (!from || day >= from) &&
    (!to || day <= to)
  );
}

/** Adds a price from a date, or replaces the one of that date. */
const setPrice = (
  path: string,
  permission: "memberships.manage" | "online.sale",
  store: typeof planStore,
  objectType: "plan_price" | "pass_price",
) =>
  http.post(path, async ({ cookies, request }) => {
    const me = await requirePermission(cookies, permission);
    if (me instanceof Response) return me;
    const parsed = planPriceSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return errorsOf(parsed.error.issues);
    const plan = await store.read();
    const { priceCents, effectiveFrom } = parsed.data;
    const replaced = plan.prices.find((p) => p.effectiveFrom === effectiveFrom);
    const prices = [
      { priceCents, effectiveFrom, createdBy: person(me) },
      ...plan.prices.filter((p) => p !== replaced),
    ].sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
    await store.write({ ...plan, prices });
    await recordAudit(me, {
      action: `${objectType}.set`,
      objectType,
      objectId: effectiveFrom,
      changes: [{ field: "priceCents", from: replaced?.priceCents ?? null, to: priceCents }],
    });
    return HttpResponse.json({ plan: { ...plan, prices } }, { status: 201 });
  });

export const systemHandlers: RequestHandler[] = [
  http.get("/api/v1/settings", async ({ cookies }) => {
    await delay(300);
    const me = await requirePermission(cookies, "system.manage");
    if (me instanceof Response) return me;
    return HttpResponse.json(await settingsStore.read());
  }),

  http.patch("/api/v1/settings", async ({ cookies, request }) => {
    const me = await requirePermission(cookies, "system.manage");
    if (me instanceof Response) return me;
    const parsed = settingsSchema.partial().safeParse(await request.json().catch(() => null));
    if (!parsed.success) return errorsOf(parsed.error.issues);
    const saved = await settingsStore.read();
    const settings = { ...saved.settings, ...parsed.data };
    // Grouped settings are listed one field per line in the log.
    const flat = (value: typeof settings) =>
      Object.fromEntries(
        Object.entries(value).flatMap(([key, field]) =>
          field && typeof field === "object" && !Array.isArray(field)
            ? Object.entries(field).map(([sub, v]) => [`${key}.${sub}`, v])
            : [[key, field]],
        ),
      );
    const before: Record<string, unknown> = flat(saved.settings);
    const changes = Object.entries(flat(settings))
      .filter(([field, to]) => JSON.stringify(before[field]) !== JSON.stringify(to))
      .map(([field, to]) => ({ field, from: before[field], to }));
    if (!changes.length) return HttpResponse.json(saved);
    const next = { settings, updatedAt: new Date().toISOString(), updatedBy: person(me) };
    await settingsStore.write(next);
    await recordAudit(me, {
      action: "settings.updated",
      objectType: "settings",
      objectId: "settings",
      changes,
    });
    return HttpResponse.json(next);
  }),

  http.get("/api/v1/subscription-plans", async ({ cookies }) => {
    if (!(await wantsStaffList(cookies, "memberships.manage"))) return;
    await delay(300);
    return HttpResponse.json({ plan: await planStore.read() });
  }),

  http.get("/api/v1/subscription-plans", async ({ cookies }) => {
    if (sessionExpired(cookies)) return unauthorized();
    await delay(300);
    return HttpResponse.json({ plan: await publicPlan() });
  }),

  setPrice("/api/v1/subscription-plans/prices", "memberships.manage", planStore, "plan_price"),

  http.get("/api/v1/learning-pass-plan", async ({ cookies }) => {
    await delay(300);
    const me = await requirePermission(cookies, "online.sale");
    if (me instanceof Response) return me;
    return HttpResponse.json({ plan: await passStore.read() });
  }),

  setPrice("/api/v1/learning-pass-plan/prices", "online.sale", passStore, "pass_price"),

  http.get("/api/v1/audit-logs", async ({ cookies, request }) => {
    await delay(300);
    const me = await requirePermission(cookies, "system.manage");
    if (me instanceof Response) return me;
    const params = new URL(request.url).searchParams;
    const found = (await auditStore.read())
      .filter((entry) => matches(entry, params))
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
      .map((entry) => ({
        ...entry,
        // The academy's own contact details are public settings, not somebody's private data.
        changes: entry.changes.filter(
          (c) => entry.objectType === "settings" || !PRIVATE_FIELD.test(c.field),
        ),
      }));
    const { items, total, page, pageSize } = pageOf(found, params);
    return HttpResponse.json({ entries: items, total, page, pageSize });
  }),
];
