import { delay, http, HttpResponse, type RequestHandler } from "msw";

import { courses } from "@/features/catalog/data";
import {
  catalogItems,
  categoryCounts,
  paginate,
  parseCatalogQuery,
} from "@/features/catalog/query";
import { videoOf, type VideoCourse } from "@/features/learning/data";
import type { CoursePrice } from "@/lib/api/phase2";
import { features } from "@/lib/features";

import {
  forbidden,
  hasActiveSession,
  mockUser,
  sessionEmail,
  sessionExpired,
  unauthorized,
} from "../session";
import type { StoredAdminCourse } from "../admin-courses";
import { loadBatches } from "./batches-store";
import { settleDueOrders } from "./checkout";
import { isMember } from "./memberships";
import { onlineQuote } from "./online-prices";
import { pricedCourses, readPromotions } from "./promotions";
import { percentOf, priceQuote, promotionState } from "./promotions-pricing";
import { liveCourses } from "./published";
import { publicBatches, publicSeatFields } from "./public-seats";
import { fieldErrors, problem } from "./store";
import { readSettings } from "./system";

/** The courses that can still take someone, so only those are offered for free. */
async function openCourses(at: string) {
  const takes = (status: string) => status === "open" || status === "few";
  if (!features.trainerPortal)
    return pricedCourses.filter((p) => {
      const course = courses.find((c) => c.code === p.code)!;
      return takes(course.status) && Date.parse(course.deadline) > Date.parse(at);
    });
  const ctx = await loadBatches();
  return pricedCourses.filter((p) => {
    const live = ctx.courses.find((c) => c.code === p.code);
    return live !== undefined && takes(publicSeatFields(ctx, live).status);
  });
}

// shortcut: like the real API it does not know the screen flags, so with promotions or membership off
// an order can cost less than the plain fee shown. Turn those flags on together with payments.
/** The course pages, the quote endpoint and the stored order all use this, so they agree. Never call it inside `oneAtATime`. */
export async function seatQuote({
  code,
  asMember,
  at,
  attendeeCount = 1,
  freeCourseCode,
}: {
  code: string;
  asMember: boolean;
  at: string;
  attendeeCount?: number;
  freeCourseCode?: string;
}) {
  // An unpaid order past its hold gives its promotion use back first.
  if (features.payments) await settleDueOrders();
  const [settings, saved] = await Promise.all([readSettings(), readPromotions()]);
  // Only running ones are public; the admin simulate also shows the others.
  const promotions = saved.filter(
    (p) => !p.deletedAt && promotionState(p, new Date(at)) === "running",
  );
  const quote = priceQuote({
    course: pricedCourses.find((c) => c.code === code)!,
    attendeeCount,
    freeCourseCode,
    asMember,
    memberPercent: settings.memberPercent,
    stacking: settings.discountStacking,
    at,
    promotions,
    catalog: promotions.some((p) => p.type === "buy_one_get_one")
      ? await openCourses(at)
      : pricedCourses,
  });
  return quote === "quote_required"
    ? quote
    : { quote, promotions, memberPercent: settings.memberPercent };
}

/** For one seat, which always has a price. */
async function oneSeat(code: string, asMember: boolean, at: string) {
  const priced = await seatQuote({ code, asMember, at });
  if (priced === "quote_required") throw new Error("one seat always has a price");
  return priced;
}

async function coursePrice(code: string, asMember: boolean): Promise<CoursePrice> {
  const at = new Date().toISOString();
  const { quote, promotions, memberPercent } = await oneSeat(code, false, at);
  const priceCents = quote.subtotalCents;
  const eligible = pricedCourses.find((c) => c.code === code)!.memberDiscountEligible ?? true;
  const applied = quote.discounts.find((d) => d.applied && d.promotionId);
  // Buy 1 Get 1 changes no price until a free course is picked, but still gets its badge.
  const offer = quote.freeCourses.length
    ? quote.discounts.find(
        (d) => d.source === "buy_one_get_one" && d.reason === "free_course_not_chosen",
      )
    : undefined;
  const promotion = promotions.find((p) => p.id === (applied ?? offer)?.promotionId);
  return {
    code,
    priceCents,
    memberPriceCents:
      eligible && memberPercent > 0 ? priceCents - percentOf(priceCents, memberPercent) : null,
    yourPriceCents: asMember ? (await oneSeat(code, true, at)).quote.totalCents : quote.totalCents,
    promotion: promotion
      ? {
          type: promotion.type,
          name: promotion.name,
          percentOff: promotion.percentOff,
          endsAt: promotion.endsAt,
          priceCents: applied ? quote.totalCents : null,
        }
      : null,
  };
}

async function videoPrice(
  { code, title, category, fee }: VideoCourse,
  email: string | null,
): Promise<CoursePrice> {
  const priceCents = Math.round(fee * 100);
  // Gives back the promotion uses of orders past their hold.
  await settleDueOrders();
  const { memberPercent } = await readSettings();
  const { quote, promotion } = await onlineQuote({ code, title, category, priceCents }, email);
  return {
    code,
    priceCents,
    memberPriceCents: memberPercent > 0 ? priceCents - percentOf(priceCents, memberPercent) : null,
    yourPriceCents: quote.totalCents,
    promotion,
  };
}

const member = async (cookies: Record<string, string>) =>
  (await hasActiveSession(cookies)) && (await isMember(sessionEmail(cookies)));

/** Named one by one, so no other staff field can slip into a public answer. */
const publicText = ({ objectives, skills, outline, agenda }: StoredAdminCourse) => ({
  objectives,
  skills,
  outline,
  agenda,
});

/**
 * Adds the live batch fields; `page` is one course's own page, which also gets the batches and, while
 * published, the text. Unpublished and unknown courses keep what the page was built with.
 */
async function withSeats(prices: CoursePrice[], page: boolean) {
  if (!features.trainerPortal) return prices;
  const ctx = await loadBatches();
  return prices.map((price) => {
    const course = ctx.courses.find((c) => c.code === price.code);
    if (!course) return price;
    return {
      ...price,
      ...publicSeatFields(ctx, course),
      ...(page ? { batches: publicBatches(ctx, course) } : {}),
      ...(page && course.status === "published" ? publicText(course) : {}),
    };
  });
}

// Only the price, seat and text fields of the course: the pages still read the rest from features/catalog (T3.8).
export const coursePricesHandlers: RequestHandler[] = [
  http.post("/api/v1/pricing/quote", async ({ request, cookies }) => {
    if (sessionExpired(cookies)) return unauthorized();
    if (await hasActiveSession(cookies)) {
      if ((await mockUser(sessionEmail(cookies))).role !== "student") return forbidden();
    }
    const body = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    const { kind, courseCode, freeCourseCode, attendeeCount } = body;
    if (typeof courseCode !== "string" || !courseCode)
      return fieldErrors({ courseCode: "courseRequired" });
    const group = kind === "group";
    if (group && !(Number.isInteger(attendeeCount) && (attendeeCount as number) >= 2))
      return fieldErrors({ attendeeCount: "attendeeCountInvalid" });
    if (!pricedCourses.some((c) => c.code === courseCode)) return problem(404, "course_not_found");
    await delay(250);
    const priced = await seatQuote({
      code: courseCode,
      asMember: await member(cookies),
      at: new Date().toISOString(),
      attendeeCount: group ? (attendeeCount as number) : 1,
      freeCourseCode: !group && typeof freeCourseCode === "string" ? freeCourseCode : undefined,
    });
    return priced === "quote_required"
      ? problem(409, priced)
      : HttpResponse.json({ quote: priced.quote });
  }),
  http.get("/api/v1/courses", async ({ request, cookies }) => {
    if (sessionExpired(cookies)) return unauthorized();
    await delay(250);
    const params = new URL(request.url).searchParams;
    const query = parseCatalogQuery(
      Object.fromEntries([...params.keys()].map((key) => [key, params.getAll(key)])),
    );
    const videos = features.lms
      ? (await liveCourses()).filter((c) => c.published).map(videoOf)
      : [];
    const { items, total, page, totalPages } = paginate(
      catalogItems(query, false, videos),
      query.page,
    );
    const asMember = await member(cookies);
    const email = (await hasActiveSession(cookies)) ? sessionEmail(cookies) : null;
    const courses = await Promise.all(
      items.map((c) =>
        c.mode === "online_video" ? videoPrice(c, email) : coursePrice(c.code, asMember),
      ),
    );
    return HttpResponse.json({
      courses: (await withSeats(courses, false)).map((c, i) => {
        const item = items[i]!;
        return item.mode === "online_video" ? { ...item, ...c } : { ...c, title: item.title };
      }),
      total,
      page,
      totalPages,
      categoryCounts: categoryCounts(catalogItems(query, true, videos)),
    });
  }),
  http.get<{ code: string }>("/api/v1/courses/:code", async ({ params, cookies }) => {
    if (sessionExpired(cookies)) return unauthorized();
    await delay(250);
    if (!pricedCourses.some((c) => c.code === params.code)) return problem(404, "course_not_found");
    const [course] = await withSeats([await coursePrice(params.code, await member(cookies))], true);
    return HttpResponse.json({ course });
  }),
];
