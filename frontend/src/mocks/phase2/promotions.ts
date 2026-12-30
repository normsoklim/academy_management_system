import { delay, http, HttpResponse, type RequestHandler } from "msw";

import {
  coversOnline,
  DEFAULT_TIERS,
  promotionSchema,
  simulateSchema,
  type PromotionInput,
} from "@/features/admin/promotions/schema";
import { courses } from "@/features/catalog/data";
import { catalog as onlineCatalog } from "@/features/learning/data";

import { readCourses } from "../courses-store";
import { invalid } from "../session";
import { settleDueOrders } from "./checkout";
import { isAttemptOf, ordersStore, paymentsStore, type StoredOrder } from "./checkout-store";
import { promoCodeHandlers } from "./promo-codes";
import {
  priceOnline,
  priceQuote,
  promotionState,
  type PriceablePromotion,
  type PricedCourse,
} from "./promotions-pricing";
import { saleOf } from "./published";
import { fieldErrors, mockStore, problem, recordAudit, requirePermission } from "./store";
import { readSettings } from "./system";

type StoredPromotion = PriceablePromotion & { deletedAt?: string };

const seed = (
  id: string,
  usedCount: number,
  input: Partial<PromotionInput> & Pick<PromotionInput, "type" | "name" | "startsAt" | "endsAt">,
): StoredPromotion => ({
  id,
  percentOff: null,
  tiers: null,
  courseCodes: [],
  categories: [],
  freeCourseCodes: [],
  maxUses: null,
  enabled: true,
  usedCount,
  createdAt: "2026-11-20T09:00:00+07:00",
  updatedAt: "2026-11-20T09:00:00+07:00",
  ...input,
});

// Newest first, like the API.
const SEED: StoredPromotion[] = [
  seed("prm-006", 0, {
    type: "buy_one_get_one",
    name: "HR Buy 1 Get 1",
    startsAt: "2026-12-15T00:00:00+07:00",
    endsAt: "2027-01-15T23:59:00+07:00",
    categories: ["HR"],
    freeCourseCodes: ["IT2701-101", "AI2702-101", "LAW2703-101"],
    maxUses: 30,
  }),
  seed("prm-005", 0, {
    type: "early_bird",
    name: "Tax season early bird",
    percentOff: 15,
    startsAt: "2026-12-01T00:00:00+07:00",
    endsAt: "2027-01-31T23:59:00+07:00",
    categories: ["TAX"],
    enabled: false,
  }),
  seed("prm-004", 0, {
    type: "buy_one_get_one",
    name: "New year Buy 1 Get 1",
    startsAt: "2027-01-02T00:00:00+07:00",
    endsAt: "2027-01-31T23:59:00+07:00",
    categories: ["LAW"],
    freeCourseCodes: ["LAW2701-101", "HR2701-101"],
    maxUses: 30,
  }),
  seed("prm-003", 9, {
    type: "fifty_off",
    name: "Launch week half price",
    percentOff: 50,
    startsAt: "2026-12-01T00:00:00+07:00",
    endsAt: "2026-12-15T23:59:00+07:00",
    courseCodes: ["AI2601-101"],
    maxUses: 10,
  }),
  seed("prm-002", 6, {
    type: "group",
    name: "Team registration",
    tiers: DEFAULT_TIERS,
    startsAt: "2026-01-01T00:00:00+07:00",
    endsAt: "2027-12-31T23:59:00+07:00",
    categories: ["AI", "LAW", "TAX", "HR", "IT", "BUS"],
  }),
  seed("prm-001", 14, {
    type: "early_bird",
    name: "January early bird",
    percentOff: 20,
    startsAt: "2026-12-01T00:00:00+07:00",
    endsAt: "2027-01-06T23:59:00+07:00",
    categories: ["AI", "LAW"],
    maxUses: 100,
  }),
];

export const promotionsStore = mockStore<StoredPromotion[]>("promotions", SEED);

/**
 * With today's use counts: an order counts from when it is made, unless it closes unpaid. `skip`
 * leaves out open unpaid orders, never paid or free ones.
 */
export async function readPromotions(
  skip?: (order: StoredOrder) => boolean,
): Promise<StoredPromotion[]> {
  const [all, orders, payments] = await Promise.all([
    promotionsStore.read(),
    ordersStore.read(),
    paymentsStore.read(),
  ]);
  const used = orders
    .filter(
      (o) =>
        o.freeAt ||
        payments.some((p) => p.paidAt && isAttemptOf(o)(p)) ||
        (!o.closed && !skip?.(o)),
    )
    .flatMap((o) => o.quote.discounts)
    .filter((d) => d.applied);
  return all.map((p) => ({
    ...p,
    usedCount: p.usedCount + used.filter((d) => d.promotionId === p.id).length,
  }));
}

export const pricedCourses: PricedCourse[] = courses.map((c) => ({
  code: c.code,
  title: c.title,
  category: c.category,
  startsAt: c.startsAt,
  priceCents: Math.round(c.fee * 100),
}));

/** What staff can pick: the admin course list, with courses and fees added since the build. */
const staffCourses = async () =>
  (await readCourses())
    .filter((c) => !c.deleted)
    .map((c) => ({ ...c, priceCents: Math.round(c.fee * 100) }));

// JSON drops the undefined key, so deletedAt never reaches the client.
const view = (p: StoredPromotion) => ({
  ...p,
  deletedAt: undefined,
  state: promotionState(p, new Date()),
});

const notFound = () => problem(404, "promotion_not_found");

/** The parsed input, or the 400 to return. A deleted course may stay, or it could not be paused. */
async function readInput(request: Request, saved?: StoredPromotion) {
  const bad = await invalid(promotionSchema, request.clone());
  if (bad) return bad;
  const input = promotionSchema.parse(await request.json());
  const listed: { code: string }[] = await staffCourses();
  const known = (codes: string[], kept: string[] = [], also: { code: string }[] = []) =>
    codes.every((c) => kept.includes(c) || [...listed, ...also].some((k) => k.code === c));
  const online = coversOnline(input.type) ? onlineCatalog : [];
  if (!known(input.courseCodes, saved?.courseCodes, online))
    return fieldErrors({ courseCodes: "coursesInvalid" });
  if (!known(input.freeCourseCodes, saved?.freeCourseCodes))
    return fieldErrors({ freeCourseCodes: "coursesInvalid" });
  return input;
}

export const promotionsHandlers: RequestHandler[] = [
  ...promoCodeHandlers,

  http.get("/api/admin/promotions", async ({ cookies }) => {
    await delay(300);
    const me = await requirePermission(cookies, "promotions.manage");
    if (me instanceof Response) return me;
    await settleDueOrders();
    const all = await readPromotions();
    return HttpResponse.json({ promotions: all.filter((p) => !p.deletedAt).map(view) });
  }),

  http.get("/api/admin/promotions/:id", async ({ params, cookies }) => {
    await delay(300);
    const me = await requirePermission(cookies, "promotions.manage");
    if (me instanceof Response) return me;
    await settleDueOrders();
    const found = (await readPromotions()).find((p) => p.id === params.id && !p.deletedAt);
    return found ? HttpResponse.json({ promotion: view(found) }) : notFound();
  }),

  http.post("/api/admin/promotions/simulate", async ({ request, cookies }) => {
    const me = await requirePermission(cookies, "promotions.manage");
    if (me instanceof Response) return me;
    const bad = await invalid(simulateSchema, request.clone());
    if (bad) return bad;
    const input = simulateSchema.parse(await request.json());
    const listed = await staffCourses();
    const online = onlineCatalog.find((c) => c.code === input.courseCode);
    const course = listed.find((c) => c.code === input.courseCode);
    if (!online && !course) return problem(404, "course_not_found");
    if (online && input.attendeeCount > 1)
      return fieldErrors({ attendeeCount: "attendeeCountInvalid" });
    // Orders past their hold give their use back, as in the student's price.
    await settleDueOrders();
    const settings = await readSettings();
    const priced = {
      memberPercent: settings.memberPercent,
      stacking: settings.discountStacking,
      promotions: (await readPromotions()).filter((p) => !p.deletedAt),
    };
    const quote = online
      ? priceOnline({
          ...priced,
          course: { ...online, priceCents: (await saleOf(online.code)).priceCents },
          asMember: input.asMember,
          at: input.at,
        })
      : priceQuote({
          ...input,
          ...priced,
          course: course!,
          catalog: listed.filter((c) => c.status === "published"),
        });
    return quote === "quote_required" ? problem(409, quote) : HttpResponse.json({ quote });
  }),

  http.post("/api/admin/promotions", async ({ request, cookies }) => {
    const me = await requirePermission(cookies, "promotions.manage");
    if (me instanceof Response) return me;
    const input = await readInput(request);
    if (input instanceof Response) return input;
    const all = await promotionsStore.read();
    const now = new Date().toISOString();
    const id = `prm-${String(all.length + 1).padStart(3, "0")}`;
    const created = { ...input, id, usedCount: 0, createdAt: now, updatedAt: now };
    await promotionsStore.write([created, ...all]);
    await recordAudit(me, {
      action: "promotion.created",
      objectType: "promotion",
      objectId: id,
      changes: Object.entries(input).map(([field, to]) => ({ field, from: null, to })),
    });
    return HttpResponse.json({ promotion: view(created) }, { status: 201 });
  }),

  http.patch("/api/admin/promotions/:id", async ({ params, request, cookies }) => {
    const me = await requirePermission(cookies, "promotions.manage");
    if (me instanceof Response) return me;
    const all = await promotionsStore.read();
    const found = all.find((p) => p.id === params.id && !p.deletedAt);
    if (!found) return notFound();
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as { type?: unknown } | null;
    if (body?.type !== undefined && body.type !== found.type) return problem(409, "type_locked");
    const input = await readInput(request, found);
    if (input instanceof Response) return input;
    const updated = { ...found, ...input, updatedAt: new Date().toISOString() };
    await promotionsStore.write(all.map((p) => (p === found ? updated : p)));
    await recordAudit(me, {
      action: "promotion.updated",
      objectType: "promotion",
      objectId: found.id,
      changes: (Object.keys(input) as (keyof PromotionInput)[])
        .filter((key) => JSON.stringify(found[key]) !== JSON.stringify(input[key]))
        .map((field) => ({ field, from: found[field], to: input[field] })),
    });
    const counted = (await readPromotions()).find((p) => p.id === updated.id)!;
    return HttpResponse.json({ promotion: view(counted) });
  }),

  http.delete("/api/admin/promotions/:id", async ({ params, cookies }) => {
    const me = await requirePermission(cookies, "promotions.manage");
    if (me instanceof Response) return me;
    const all = await promotionsStore.read();
    const found = all.find((p) => p.id === params.id && !p.deletedAt);
    if (!found) return notFound();
    const deletedAt = new Date().toISOString();
    await promotionsStore.write(all.map((p) => (p === found ? { ...p, deletedAt } : p)));
    await recordAudit(me, {
      action: "promotion.deleted",
      objectType: "promotion",
      objectId: found.id,
      changes: [{ field: "name", from: found.name, to: null }],
    });
    return new HttpResponse(null, { status: 200 });
  }),
];
