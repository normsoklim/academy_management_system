import { http, HttpResponse, delay, type RequestHandler } from "msw";

import type {
  AdminCertificate,
  CertificateCandidate,
  CertificateReport,
  EligibilityReason,
} from "@/features/admin/certificates/api";
import { issueSchema, revokeSchema } from "@/features/admin/certificates/schema";
import type { AssessmentResult, CompletionRules } from "@/lib/api/phase2";
import { features } from "@/lib/features";

import { onlineCertificatePdf, pdf } from "./certificate-pdf";
import { certificatesOf } from "./learning";
import { oneCertificateAtATime } from "./checkout-store";
import {
  completionStore,
  seedCompletions,
  type OnlineCompletion,
  type OnlineSnapshot,
} from "./lms-certificates";
import { forbidden, hasActiveSession, mockUser, sessionEmail, unauthorized } from "../session";
import {
  fieldErrors,
  mockStore,
  pageOf,
  person,
  problem,
  recordAudit,
  requirePermission,
} from "./store";
import { attendanceRate, attendanceTally, loadBatches, view } from "./batches-store";

// Certificates (P2.5-06 to P2.5-14 draft). Fake people only. Each certificate is stored with its
// verification token, which leaves only in the student's own verificationUrl and the PDF's QR code.
// shortcut: besides the live batch data, fixed sample completions fill the screens with people who
// have no registration; drop them when the batch seeds hold enough completed enrollments.
type StoredCertificate = AdminCertificate & { token: string; online?: OnlineSnapshot };

/** For staff answers: without the token, and without the snapshot, which holds an email. */
const withoutToken = (stored: StoredCertificate): AdminCertificate => {
  const certificate: Partial<StoredCertificate> & AdminCertificate = { ...stored };
  delete certificate.token;
  delete certificate.online;
  return certificate;
};

/** 128 random bits, unrelated to the number. */
const newToken = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

export function isEligibleForCertificate(input: {
  completed: boolean;
  /** Ended sessions of the batch. */
  sessions: number;
  attended: number;
  unmarked: number;
  rules: CompletionRules;
  result: AssessmentResult | null;
}): CertificateCandidate["eligibility"] {
  const { completed, sessions, attended, unmarked, rules, result } = input;
  const reasons: EligibilityReason[] = [];
  if (!completed) reasons.push("batch_not_completed");
  if (!sessions) reasons.push("no_sessions");
  if (unmarked) reasons.push("attendance_unmarked");
  // Multiplied out, so the unrounded rate is compared.
  if (attended * 100 < rules.minAttendance * sessions) reasons.push("attendance_below_minimum");
  if (rules.assessment !== "none") {
    const score = result?.score ?? null;
    if (!result || (rules.assessment === "score" && score === null))
      reasons.push("assessment_missing");
    else if (rules.assessment === "score" ? score! < rules.passMark! : !result.passed)
      reasons.push("assessment_failed");
  }
  return { eligible: reasons.length === 0, reasons };
}

type Completion = CertificateCandidate & { startsAt: string | null; online?: OnlineSnapshot };

const batches = {
  "AI2601-101": {
    courseTitle: "Double Your Productivity With AI",
    startsAt: "2026-12-20T08:30:00+07:00",
    endsAt: "2026-12-20T16:00:00+07:00",
  },
  "AI2603-101": {
    courseTitle: "AI for Research and Reporting",
    startsAt: "2026-12-14T17:30:00+07:00",
    endsAt: "2026-12-18T19:30:00+07:00",
  },
};

// The numbers start at 900000 so that no new registration is given one of them.
function completion(
  number: number,
  studentId: string,
  name: string,
  courseCode: keyof typeof batches,
  attendanceRate: number | null,
  reasons: EligibilityReason[] = [],
): Completion {
  return {
    reference: `ENR-2026-${String(number).padStart(6, "0")}`,
    studentId,
    name,
    courseCode,
    ...batches[courseCode],
    kind: "batch",
    completedAt: null,
    attendanceRate,
    assessment: null,
    eligibility: { eligible: reasons.length === 0, reasons },
  };
}

const samples: Completion[] = [
  completion(900036, "STU-2026-00036", "Nhem Dalin", "AI2603-101", 100),
  completion(900030, "STU-2026-00030", "Ouk Rotha", "AI2603-101", 100),
  completion(900027, "STU-2026-00027", "Seng Pisey", "AI2603-101", 80),
  completion(900048, "STU-2026-00049", "Chea Ratana", "AI2603-101", 0, [
    "attendance_below_minimum",
  ]),
];

// Who already has a certificate, newest number first. A revoked one leaves no completion behind,
// so it does not show up as ready again.
const holders = [
  { number: 38, holder: completion(900041, "STU-2026-00041", "Ly Kimheng", "AI2601-101", 100) },
  { number: 37, holder: completion(900042, "STU-2026-00040", "Chan Sreymom", "AI2601-101", 100) },
  { number: 36, holder: completion(900043, "STU-2026-00039", "Pich Rathana", "AI2601-101", 100) },
  { number: 35, holder: completion(900044, "STU-2026-00038", "Mao Vuthy", "AI2601-101", 100) },
  { number: 31, holder: completion(900045, "STU-2026-00037", "Tep Navy", "AI2601-101", 100) },
  { number: 30, holder: completion(900046, "STU-2026-00035", "Yim Chantha", "AI2601-101", 100) },
  // The signed-in mock student, so there is an own PDF to download.
  { number: 29, holder: completion(900047, "STU-2026-00003", "SOK Malis", "AI2601-101", 100) },
];
const revokedSeed = 31;
samples.push(...holders.filter((h) => h.number !== revokedSeed).map((h) => h.holder));

/** An online course is recorded as finished only once every lesson and quiz is done. */
const onlineCompletion = (c: OnlineCompletion): Completion => ({
  ...c,
  kind: "online",
  startsAt: null,
  endsAt: null,
  attendanceRate: null,
  assessment: null,
  eligibility: { eligible: true, reasons: [] },
});

/** Confirmed enrollments of completed certificate courses, then the samples without batch data. */
async function completions(): Promise<Completion[]> {
  const ctx = await loadBatches();
  const live = ctx.courses
    .filter((course) => course.certificate)
    .map((course) => view(ctx, course))
    .filter((batch) => batch.status === "completed")
    .flatMap((batch) =>
      batch.roster.map(({ reference, studentId, name }): Completion => {
        const tally = attendanceTally(batch, [reference]);
        const rules = batch.record.completionRules;
        const result =
          rules.assessment === "none" ? null : (batch.record.results[reference] ?? null);
        const { code: courseCode, title: courseTitle, startsAt, endsAt } = batch.course;
        return {
          reference,
          studentId,
          name,
          courseCode,
          courseTitle,
          kind: "batch",
          startsAt,
          endsAt,
          completedAt: null,
          attendanceRate: attendanceRate(tally),
          assessment: result,
          eligibility: isEligibleForCertificate({
            completed: true,
            sessions: tally.sessions,
            attended: tally.present + tally.late,
            unmarked: tally.unmarked,
            rules,
            result,
          }),
        };
      }),
    );
  const registered = new Set(ctx.registrations.map((r) => r.reference));
  return [
    ...(features.lms ? (await completionStore.read()).map(onlineCompletion) : []),
    ...live,
    ...samples.filter((sample) => !registered.has(sample.reference)),
  ];
}

const admin = { id: "usr-admin", name: "Administrator" };

const certificateNumber = (year: string, sequence: number) =>
  `CERT-${year}-${String(sequence).padStart(5, "0")}`;

function certificateFor(source: Completion, number: string, issuedAt: string): AdminCertificate {
  const { reference, studentId, name, courseCode, courseTitle } = source;
  const { kind, startsAt, endsAt, completedAt } = source;
  return {
    number,
    status: "valid",
    reference,
    studentId,
    studentName: name,
    courseCode,
    courseTitle,
    kind,
    startsAt,
    endsAt,
    completedAt,
    issuedAt,
    issuedBy: admin,
    revokedAt: null,
    revokedBy: null,
    revokeReason: null,
  };
}

// shortcut: the two "demo-" tokens are readable so people and E2E can open /verify/<token>; real
// tokens never follow from the number.
const seedTokens: Record<number, string> = {
  38: "131158a7d696ffd0f6910bf666353d11",
  37: "8e1828ee6dc3935b58370fab66ccff32",
  36: "56a23295dc16771356b82cfac72d1214",
  35: "760ca8887dcfe305b3b7bb2e4c7181ae",
  31: "demo-CERT-2026-00031",
  30: "1c65f0fd3b86c2c2df45bac75705e782",
  29: "demo-CERT-2026-00029",
};

const seedCertificates = holders.map(({ number, holder }): StoredCertificate => {
  const certificate = {
    ...certificateFor(holder, certificateNumber("2026", number), "2026-12-21T03:00:00.000Z"),
    token: seedTokens[number]!,
  };
  return number === revokedSeed
    ? {
        ...certificate,
        status: "revoked",
        revokedAt: "2026-12-22T02:00:00.000Z",
        revokedBy: admin,
        revokeReason: "Name was spelled wrongly",
      }
    : certificate;
});

const finished = seedCompletions[0]!;
seedCertificates.push({
  ...certificateFor(onlineCompletion(finished), "CERT-2026-00012", finished.completedAt),
  online: finished.online,
  token: "demo-CERT-2026-00012",
});

export const certificateStore = mockStore("certificates", seedCertificates);

/** With the LMS off, staff see nothing of the online courses. */
const staffCertificates = async () =>
  (await certificateStore.read()).filter((c) => features.lms || c.kind === "batch");

/** Gives each its certificate, with the next numbers. Only inside `oneCertificateAtATime`. */
async function issueTo(sources: Completion[], by: Parameters<typeof recordAudit>[0]) {
  const certificates = await certificateStore.read();
  const now = new Date().toISOString();
  const year = day(now).slice(0, 4);
  // Nothing is ever deleted, so the highest number of the year is never handed out again.
  const last = Math.max(
    0,
    ...certificates
      .filter((c) => c.number.startsWith(`CERT-${year}-`))
      .map((c) => Number(c.number.slice(10))),
  );
  const created = sources.map((source, i): StoredCertificate => ({
    ...certificateFor(source, certificateNumber(year, last + i + 1), now),
    issuedBy: by && person(by),
    ...(source.online ? { online: source.online } : {}),
    token: newToken(),
  }));
  await certificateStore.write([...certificates, ...created]);
  for (const certificate of created) {
    await recordAudit(by, {
      action: "certificate.issued",
      objectType: "certificate",
      objectId: certificate.number,
      changes: [{ field: "status", from: null, to: "valid" }],
    });
  }
  return created;
}

/**
 * Records a finished online course, once. It waits for an Administrator, unless the course issues
 * by itself (D41).
 */
export const finishOnline = (completion: Omit<OnlineCompletion, "reference">, approve: boolean) =>
  oneCertificateAtATime(async () => {
    const all = await completionStore.read();
    const { online, courseCode, completedAt } = completion;
    if (all.some((c) => c.online.email === online.email && c.courseCode === courseCode)) return;
    const year = day(completedAt).slice(0, 4);
    const count = all.filter((c) => c.reference.startsWith(`CMP-${year}-`)).length + 1;
    const reference = `CMP-${year}-${String(count).padStart(6, "0")}`;
    const added = { reference, ...completion };
    await completionStore.write([...all, added]);
    if (!approve) await issueTo([onlineCompletion(added)], null);
  });

// Successful lookups made here, on top of the samples: the day and the kind, never who.
const lookupStore = mockStore<{ day: string; by: string }[]>("certificate-lookups", []);

// December QR scans and number searches, for the report.
const lookups = Array.from({ length: 121 }, (_, i) => ({
  day: `2026-12-${String((i % 22) + 1).padStart(2, "0")}`,
  by: i < 112 ? "token" : "number",
}));

/** Calendar day in Asia/Phnom_Penh (UTC+7, no daylight saving). */
const day = (iso: string) => new Date(Date.parse(iso) + 7 * 3_600_000).toISOString().slice(0, 10);

const isDate = (value: string | null) => /^\d{4}-\d{2}-\d{2}$/.test(value ?? "");

function period(params: URLSearchParams) {
  const from = isDate(params.get("from")) ? params.get("from")! : "";
  const to = isDate(params.get("to")) ? params.get("to")! : "";
  return (date: string) => (!from || date >= from) && (!to || date <= to);
}

const matches = (needle: string | null, ...values: string[]) =>
  !needle?.trim() || values.join(" ").toLowerCase().includes(needle.trim().toLowerCase());

/** The last class day, or the day an online course was finished. */
const endOf = (c: Completion) => (c.endsAt ?? c.completedAt)!;

const hasValid = (certificates: StoredCertificate[], reference: string) =>
  certificates.some((c) => c.reference === reference && c.status === "valid");

const noStore = { "Cache-Control": "no-store" };
const answer = (body: object, status = 200) =>
  HttpResponse.json(body, { status, headers: noStore });
// One answer for unknown and malformed, so neither can be told apart.
const notFound = () => answer({ code: "certificate_not_found" }, 404);

async function countLookup(by: "token" | "number") {
  await lookupStore.write([
    ...(await lookupStore.read()),
    { day: day(new Date().toISOString()), by },
  ]);
}

export const certificatesHandlers: RequestHandler[] = [
  http.get("/api/v1/certificates/my-certificates", async ({ cookies, request }) => {
    await delay(300);
    if (!(await hasActiveSession(cookies))) return unauthorized();
    const me = await mockUser(sessionEmail(cookies));
    if (me.role !== "student") return forbidden();
    const url = new URL(request.url);
    const own = (await certificateStore.read())
      // Online certificates have their own page, GET /api/v1/me/learning/certificates.
      .filter((c) => c.studentId === me.id && c.kind === "batch")
      .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt) || b.number.localeCompare(a.number))
      .map((c) => ({
        number: c.number,
        status: c.status,
        courseCode: c.courseCode,
        courseTitle: c.courseTitle,
        startsAt: c.startsAt,
        endsAt: c.endsAt,
        issuedAt: c.issuedAt,
        revokedAt: c.revokedAt,
        verificationUrl: `${url.origin}/verify/${c.token}`,
      }));
    const { items, ...page } = pageOf(own, url.searchParams);
    return answer({ certificates: items, ...page });
  }),

  http.get("/api/v1/verify/number/:number", async ({ params }) => {
    await delay(300);
    const number = String(params.number).trim().toUpperCase();
    const found = (await certificateStore.read()).find((c) => c.number === number);
    if (!found) return notFound();
    await countLookup("number");
    const { status, courseTitle, issuedAt } = found;
    return answer({ certificate: { status, courseTitle, issuedAt } });
  }),

  http.get("/api/v1/verify/:token", async ({ params }) => {
    await delay(300);
    // shortcut: no limiter in the mocks; this word shows the screen's "too many tries" state.
    if (params.token === "rate-limited") return answer({ code: "rate_limited" }, 429);
    const found = (await certificateStore.read()).find((c) => c.token === params.token);
    if (!found) return notFound();
    await countLookup("token");
    const { status, studentName, courseTitle, courseCode, issuedAt, revokedAt } = found;
    return answer({
      certificate: {
        status,
        studentName,
        courseTitle,
        courseCode,
        ...(found.kind === "batch" ? { startsAt: found.startsAt, endsAt: found.endsAt } : {}),
        issuedAt,
        revokedAt,
      },
    });
  }),

  http.get("/api/v1/certificates/candidates", async ({ cookies, request }) => {
    await delay(300);
    const me = await requirePermission(cookies, "certificates.view");
    if (me instanceof Response) return me;
    const params = new URL(request.url).searchParams;
    const certificates = await certificateStore.read();
    const eligible = params.get("eligible");
    const found = (await completions())
      .filter(
        (c) =>
          !hasValid(certificates, c.reference) &&
          matches(params.get("q"), c.name, c.studentId, c.reference) &&
          (!params.get("course") || c.courseCode === params.get("course")) &&
          (eligible !== "true" || c.eligibility.eligible) &&
          (eligible !== "false" || !c.eligibility.eligible),
      )
      .sort((a, b) => Date.parse(endOf(b)) - Date.parse(endOf(a)))
      // The candidate shape has no start date, and never the email.
      .map(
        (c): CertificateCandidate =>
          ({ ...c, startsAt: undefined, online: undefined }) as CertificateCandidate,
      );
    const { items, ...page } = pageOf(found, params);
    return HttpResponse.json({ candidates: items, ...page });
  }),

  http.post("/api/v1/certificates", async ({ cookies, request }) => {
    const me = await requirePermission(cookies, "certificates.manage");
    if (me instanceof Response) return me;
    const parsed = issueSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success || new Set(parsed.data.references).size !== parsed.data.references.length)
      return fieldErrors({ references: "referencesInvalid" });
    const { references } = parsed.data;
    return oneCertificateAtATime(async () => {
      const certificates = await certificateStore.read();
      const issued = references.filter((reference) => hasValid(certificates, reference));
      if (issued.length) return problem(409, "already_issued", { references: issued });
      const all = await completions();
      const sources = references.map((r) => all.find((c) => c.reference === r));
      const notEligible = references.filter((_, i) => !sources[i]?.eligibility.eligible);
      if (notEligible.length) return problem(409, "not_eligible", { references: notEligible });

      const created = await issueTo(sources as Completion[], me);
      return HttpResponse.json({ certificates: created.map(withoutToken) }, { status: 201 });
    });
  }),

  http.get("/api/v1/certificates", async ({ cookies, request }) => {
    await delay(300);
    const me = await requirePermission(cookies, "certificates.view");
    if (me instanceof Response) return me;
    const params = new URL(request.url).searchParams;
    const inPeriod = period(params);
    const status = params.get("status");
    const found = (await staffCertificates())
      .filter(
        (c) =>
          matches(params.get("q"), c.number, c.studentId, c.reference, c.studentName) &&
          (!params.get("course") || c.courseCode === params.get("course")) &&
          inPeriod(day(c.issuedAt)),
      )
      .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt) || b.number.localeCompare(a.number));
    const statusCounts = {
      valid: found.filter((c) => c.status === "valid").length,
      revoked: found.filter((c) => c.status === "revoked").length,
    };
    const wanted = status === "valid" || status === "revoked" ? status : null;
    const { items, ...page } = pageOf(
      found.filter((c) => !wanted || c.status === wanted),
      params,
    );
    return HttpResponse.json({ certificates: items.map(withoutToken), ...page, statusCounts });
  }),

  http.post("/api/v1/certificates/:id/revoke", async ({ cookies, request, params }) => {
    const me = await requirePermission(cookies, "certificates.manage");
    if (me instanceof Response) return me;
    const parsed = revokeSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success)
      return fieldErrors({
        reason:
          parsed.error.issues[0]?.message === "reasonTooLong" ? "reasonTooLong" : "reasonRequired",
      });
    return oneCertificateAtATime(async () => {
      const certificates = await certificateStore.read();
      const found = certificates.find((c) => c.number === params.id);
      if (!found) return problem(404, "certificate_not_found");
      if (found.status === "revoked") return problem(409, "invalid_status");
      const certificate: StoredCertificate = {
        ...found,
        status: "revoked",
        revokedAt: new Date().toISOString(),
        revokedBy: person(me),
        revokeReason: parsed.data.reason,
      };
      await certificateStore.write(certificates.map((c) => (c === found ? certificate : c)));
      await recordAudit(me, {
        action: "certificate.revoked",
        objectType: "certificate",
        objectId: certificate.number,
        changes: [{ field: "status", from: "valid", to: "revoked" }],
        reason: parsed.data.reason,
      });
      return HttpResponse.json({ certificate: withoutToken(certificate) });
    });
  }),

  http.get("/api/v1/certificates/:number/pdf", async ({ cookies, params, request }) => {
    if (!(await hasActiveSession(cookies))) return unauthorized();
    const me = await mockUser(sessionEmail(cookies));
    if (me.role !== "student" && me.role !== "coordinator" && me.role !== "admin")
      return forbidden();
    const found = (await certificateStore.read()).find((c) => c.number === params.number);
    if (!found || (me.role === "student" && found.studentId !== me.id))
      return problem(404, "certificate_not_found");
    // Mock students share one ID, so an online certificate must also be in this student's own list.
    if (me.role === "student" && found.kind === "online") {
      const { certificates } = await certificatesOf(me.email, "");
      if (!certificates.some((c) => c.number === found.number))
        return problem(404, "certificate_not_found");
    }
    // Staff may still open a revoked certificate, marked as such; the student may not.
    const revoked = found.status === "revoked";
    if (revoked && me.role === "student") return problem(409, "certificate_revoked");
    const body = found.online
      ? onlineCertificatePdf({
          ...found,
          completedAt: found.completedAt!,
          online: found.online,
          revoked,
          verificationUrl: `${new URL(request.url).origin}/verify/${found.token}`,
        })
      : pdf([
          "SAMPLE CERTIFICATE (mock data)",
          ...(revoked ? ["REVOKED"] : []),
          found.number,
          found.studentName,
          `${found.courseCode} ${found.courseTitle}`,
          `${day(found.startsAt!)} to ${day(found.endsAt!)}`,
          `Issued ${day(found.issuedAt)}`,
        ]);
    return new HttpResponse(body, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${found.number}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  }),

  http.get("/api/v1/reports/certificates", async ({ cookies, request }) => {
    await delay(300);
    const me = await requirePermission(cookies, "certificates.view");
    if (me instanceof Response) return me;
    const params = new URL(request.url).searchParams;
    const inPeriod = period(params);
    const category = params.get("category");
    const validCategory = ["AI", "LAW", "TAX", "HR", "IT", "BUS"].includes(category ?? "")
      ? category
      : null;
    const length = params.get("groupBy") === "day" ? 10 : 7;
    const report: CertificateReport = {
      summary: {
        issued: 0,
        revoked: 0,
        lookupsByToken: 0,
        lookupsByNumber: 0,
        completedBatchEnrollments: 0,
        eligibleEnrollments: 0,
      },
      byPeriod: [],
      byCourse: [],
    };
    const count = (certificate: AdminCertificate, field: "issued" | "revoked", at: string) => {
      if (!inPeriod(day(at))) return;
      const name = day(at).slice(0, length);
      let row = report.byPeriod.find((r) => r.period === name);
      if (!row) report.byPeriod.push((row = { period: name, issued: 0, revoked: 0 }));
      const { courseCode, courseTitle } = certificate;
      let course = report.byCourse.find((r) => r.courseCode === courseCode);
      if (!course) {
        const code = courseCode.match(/^[A-Z]+/)![0];
        course = { courseCode, courseTitle, category: code, issued: 0, revoked: 0 };
        report.byCourse.push(course);
      }
      report.summary[field]++;
      row[field]++;
      course[field]++;
    };
    for (const certificate of await staffCertificates()) {
      if (validCategory && !certificate.courseCode.startsWith(validCategory)) continue;
      count(certificate, "issued", certificate.issuedAt);
      if (certificate.revokedAt) count(certificate, "revoked", certificate.revokedAt);
    }
    report.byPeriod.sort((a, b) => a.period.localeCompare(b.period));
    // The sample with the revoked certificate finished the course too.
    const revokedHolder = holders.find((h) => h.number === revokedSeed)!.holder;
    for (const c of [...(await completions()), revokedHolder]) {
      if (c.kind !== "batch" || !c.endsAt || !inPeriod(day(c.endsAt))) continue;
      if (validCategory && !c.courseCode.startsWith(validCategory)) continue;
      report.summary.completedBatchEnrollments++;
      if (c.eligibility.eligible) report.summary.eligibleEnrollments++;
    }
    for (const lookup of [...lookups, ...(await lookupStore.read())]) {
      if (!inPeriod(lookup.day)) continue;
      report.summary[lookup.by === "token" ? "lookupsByToken" : "lookupsByNumber"]++;
    }
    return HttpResponse.json(report);
  }),
];
