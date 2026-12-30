import { delay, http, HttpResponse, type RequestHandler } from "msw";
import { z } from "zod";

import {
  promoCodeSchema,
  type CodeAction,
  type CodeScope,
  type CodeStatus,
  type PromoCode,
} from "@/features/admin/promotions/codes";
import { cambodiaDay } from "@/features/admin/registrations/rules";

import { invalid } from "../session";
import {
  inReview,
  isAttemptOf,
  ordersStore,
  paymentsStore,
  type StoredOrder,
} from "./checkout-store";
import { percentOf } from "./promotions-pricing";
import { fieldErrors, mockStore, problem, recordAudit, requirePermission } from "./store";
import { readSettings } from "./system";

type StoredCode = Omit<PromoCode, "status"> & {
  /** What the server keeps; the shown status also depends on the date and the use count. */
  state: "draft" | "published" | "paused";
  discountGivenCents: number;
};

const seed = (
  code: string,
  off: Partial<Pick<StoredCode, "percentOff" | "amountOffCents">>,
  scope: StoredCode["scope"],
  [startsOn, endsOn]: [string | null, string | null],
  usedCount: number,
  maxUses: number | null,
  discountGivenCents = 0,
  state: StoredCode["state"] = "published",
): StoredCode => ({
  code,
  percentOff: null,
  amountOffCents: null,
  ...off,
  scope,
  startsOn,
  endsOn,
  usedCount,
  maxUses,
  discountGivenCents,
  state,
});

const SEED: StoredCode[] = [
  seed("AIWEEK", { percentOff: 25 }, "ai", ["2026-12-21", "2026-12-27"], 5, 40, 5000),
  seed("FIRSTCLASS", { amountOffCents: 500 }, "all", ["2026-11-01", "2026-12-31"], 9, null, 4500),
  seed("NEWYEAR27", { percentOff: 15 }, "all", ["2027-01-01", "2027-01-15"], 0, 100),
  seed("LAWTALK", { percentOff: 30 }, "webinars", ["2027-01-10", "2027-01-27"], 0, 50),
  seed("TEAMSKILLS", { percentOff: 18 }, "bus_hr", [null, null], 0, 60, 0, "draft"),
  seed("OPENHOUSE", { percentOff: 20 }, "all", ["2026-12-12", "2026-12-14"], 6, 38, 4800),
];

export const promoCodesStore = mockStore<StoredCode[]>("promo-codes", SEED);

export function codeStatus(c: StoredCode, today = cambodiaDay(new Date().toISOString())) {
  if (c.state === "draft") return "draft";
  if ((c.maxUses !== null && c.usedCount >= c.maxUses) || (c.endsOn !== null && today > c.endsOn))
    return "ended";
  if (c.state === "paused") return "paused";
  return c.startsOn !== null && today < c.startsOn ? "scheduled" : "live";
}

/**
 * The codes with what orders did with them, on top of the seed numbers: `usedCount` and the money
 * count paid orders, `held` the unpaid ones that keep a use. Never write these back to the store.
 */
export async function readCodes(skip?: (order: StoredOrder) => boolean) {
  const [codes, orders, payments] = await Promise.all([
    promoCodesStore.read(),
    ordersStore.read(),
    paymentsStore.read(),
  ]);
  const uses = orders.flatMap((order) => {
    const applied = order.quote.discounts.filter((d) => d.applied && d.source === "code");
    if (!applied.length) return [];
    const attempts = payments.filter(isAttemptOf(order));
    const paid = Boolean(order.freeAt) || attempts.some((p) => p.paidAt);
    // A closed order keeps its use while Finance still checks its late payment.
    const held = !paid && (!order.closed || attempts.some(inReview)) && !skip?.(order);
    return applied.map((d) => ({ ...d, paid, held }));
  });
  return codes.map((c) => {
    const mine = uses.filter((u) => u.promotionId === c.code);
    const paid = mine.filter((u) => u.paid);
    return {
      ...c,
      usedCount: c.usedCount + paid.length,
      discountGivenCents: c.discountGivenCents + paid.reduce((sum, u) => sum + u.amountCents, 0),
      held: mine.filter((u) => u.held).length,
    };
  });
}

/** The online courses each scope covers, by category. */
const COVERS: Record<CodeScope, (category: string) => boolean> = {
  all: () => true,
  ai: (c) => c === "AI",
  law: (c) => c === "LAW",
  bus_hr: (c) => c === "BUS" || c === "HR",
  webinars: () => false,
};

/** A code a student may use on this online course now. One answer for every code that is not live. */
export async function usableCode(
  code: string,
  category: string,
  skip: (order: StoredOrder) => boolean,
) {
  const found = (await readCodes(skip)).find((c) => c.code === code);
  // Held uses count against the limit, so it cannot be passed.
  if (!found || codeStatus({ ...found, usedCount: found.usedCount + found.held }) !== "live")
    return "codeInvalid";
  return COVERS[found.scope](category) ? found : "codeNotForCourse";
}

const promoBody = z.object({
  promoCode: z.string().max(40).trim().toUpperCase().min(1).nullish(),
});

/** The asked code of an order: undefined keeps the one applied, null removes it. */
export async function readPromoCode(request: Request) {
  const text = await request.text();
  if (!text) return undefined;
  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {}
  const parsed = promoBody.safeParse(body);
  return parsed.success ? parsed.data.promoCode : fieldErrors({ promoCode: "codeInvalid" });
}

// JSON drops the undefined key, so `held` never reaches the client.
const view = ({ state, discountGivenCents, ...c }: StoredCode & { held?: number }): PromoCode => ({
  ...c,
  ...{ held: undefined },
  status: codeStatus({ state, discountGivenCents, ...c }),
});

const MOVES: Record<CodeAction, { from: CodeStatus; to: StoredCode["state"] }> = {
  pause: { from: "live", to: "paused" },
  resume: { from: "paused", to: "published" },
  stop: { from: "scheduled", to: "draft" },
  schedule: { from: "draft", to: "published" },
};

// The price check is about one sample course.
const COURSE_CENTS = 4000;

const checkSchema = z.object({
  isMember: z.boolean(),
  earlyBird: z.boolean(),
  attendeeCount: z.number().int().min(1),
  code: z.string().nullable(),
});

const BASE = "/api/v1/promo-codes";

export const promoCodeHandlers: RequestHandler[] = [
  http.get(BASE, async ({ cookies }) => {
    await delay(300);
    const me = await requirePermission(cookies, "promotions.manage");
    if (me instanceof Response) return me;
    const all = await readCodes();
    const { memberPercent, earlyBirdPercent, earlyBirdDays, groupTiers } = await readSettings();
    return HttpResponse.json({
      promoCodes: all.map(view),
      standing: { memberPercent, earlyBirdPercent, earlyBirdDays, groupTiers },
      summary: {
        since: "2026-11-01",
        uses: all.reduce((sum, c) => sum + c.usedCount, 0),
        discountGivenCents: all.reduce((sum, c) => sum + c.discountGivenCents, 0),
      },
    });
  }),

  http.post(`${BASE}/check`, async ({ request, cookies }) => {
    const me = await requirePermission(cookies, "promotions.manage");
    if (me instanceof Response) return me;
    const bad = await invalid(checkSchema, request.clone());
    if (bad) return bad;
    const input = checkSchema.parse(await request.json());
    if (input.attendeeCount >= 20) return problem(409, "quote_required");
    const found = input.code ? (await readCodes()).find((c) => c.code === input.code) : undefined;
    if (input.code && !found) return problem(404, "promo_code_not_found");
    // shortcut: discountStacking is ignored (D17 default is off); add it if the setting is ever used.
    const settings = await readSettings();
    const tier = settings.groupTiers.find(
      (t) => input.attendeeCount >= t.min && (t.max === null || input.attendeeCount <= t.max),
    );
    // Listed in tie order: on a tie the earlier one wins, so the member benefit goes first.
    const offers = [
      input.isMember && {
        source: "member",
        amountCents: percentOf(COURSE_CENTS, settings.memberPercent),
      },
      input.earlyBird && {
        source: "early_bird",
        amountCents: percentOf(COURSE_CENTS, settings.earlyBirdPercent),
      },
      tier?.percent && { source: "group", amountCents: percentOf(COURSE_CENTS, tier.percent) },
      found &&
        codeStatus(found) === "live" && {
          source: "code",
          amountCents: Math.min(
            COURSE_CENTS,
            found.amountOffCents ?? percentOf(COURSE_CENTS, found.percentOff ?? 0),
          ),
        },
    ]
      .filter((o) => !!o)
      .sort((a, b) => b.amountCents - a.amountCents);
    return HttpResponse.json({
      check: {
        coursePriceCents: COURSE_CENTS,
        totalCents: COURSE_CENTS - (offers[0]?.amountCents ?? 0),
        lines: offers.map((o, i) => ({ ...o, applied: i === 0 })),
        code: found ? { code: found.code, status: codeStatus(found) } : null,
      },
    });
  }),

  http.post(BASE, async ({ request, cookies }) => {
    const me = await requirePermission(cookies, "promotions.manage");
    if (me instanceof Response) return me;
    const bad = await invalid(promoCodeSchema, request.clone());
    if (bad) return bad;
    const input = promoCodeSchema.parse(await request.json());
    const all = await promoCodesStore.read();
    if (all.some((c) => c.code === input.code)) return fieldErrors({ code: "codeTaken" });
    const created: StoredCode = { ...input, usedCount: 0, discountGivenCents: 0, state: "draft" };
    await promoCodesStore.write([created, ...all]);
    await recordAudit(me, {
      action: "promotion.created",
      objectType: "promotion",
      objectId: created.code,
      changes: Object.entries(input).map(([field, to]) => ({ field, from: null, to })),
    });
    return HttpResponse.json({ promoCode: view(created) }, { status: 201 });
  }),

  http.post(`${BASE}/:code/:action`, async ({ params, cookies }) => {
    const me = await requirePermission(cookies, "promotions.manage");
    if (me instanceof Response) return me;
    const all = await promoCodesStore.read();
    const found = (await readCodes()).find((c) => c.code === params.code);
    const move = MOVES[params.action as CodeAction];
    if (!found || !move) return problem(404, "promo_code_not_found");
    const from = codeStatus(found);
    const updated = { ...found, state: move.to };
    const to = codeStatus(updated);
    // A draft needs dates that have not passed before it can be scheduled.
    if (from !== move.from || (params.action === "schedule" && (!found.endsOn || to === "ended")))
      return problem(409, "invalid_state");
    // The stored row keeps its own numbers.
    await promoCodesStore.write(
      all.map((c) => (c.code === found.code ? { ...c, state: move.to } : c)),
    );
    await recordAudit(me, {
      action: "promotion.updated",
      objectType: "promotion",
      objectId: found.code,
      changes: [{ field: "status", from, to }],
    });
    return HttpResponse.json({ promoCode: view(updated) });
  }),
];
