import { delay, http, HttpResponse, passthrough } from "msw";

import {
  otpSchema,
  profileInputSchema,
  type OtpInput,
  type ProfileInput,
} from "@/features/account/schema";
import {
  COURSE_CATEGORIES,
  COURSE_LEVELS,
  nextCourseCode,
  type CourseCategory,
  type CourseLevel,
} from "@/features/admin/courses/code";
import {
  canArchiveCourse,
  canEditCourse,
  canPublishCourse,
} from "@/features/admin/courses/permissions";
import { courseRequestSchema, isoToLocalInput } from "@/features/admin/courses/schema";
import { eventRequestSchema, type EventRequestInput } from "@/features/admin/events/schema";
import { nextEventSlug } from "@/features/admin/events/slug";
import { buildAdminDashboard } from "@/features/admin/dashboard/compute";
import {
  canSetInquiryStatus,
  INQUIRY_STATUSES,
  matchesInquiryFilters,
  parseInquiryFilters,
  type InquiryStatus,
} from "@/features/admin/inquiries/rules";
import { buildAdminReport, parseReportFilters } from "@/features/admin/reports/compute";
import {
  cambodiaDay,
  canSetRegistrationStatus,
  matchesRegistrationFilters,
  parseRegistrationFilters,
} from "@/features/admin/registrations/rules";
import { studentEnrollments, studentsFromRegistrations } from "@/features/admin/students/rules";
import {
  nextTrainerId,
  photoProblem,
  trainerRequestSchema,
  type TrainerRequestInput,
} from "@/features/admin/trainers/schema";
import { createStaffSchema, type CreateStaffInput } from "@/features/admin/users/schema";
import { changePasswordSchema, loginSchema, registerRequestSchema } from "@/features/auth/schema";
import { courses } from "@/features/catalog/data";
import { inquirySchema, type InquiryInput } from "@/features/contact/schema";
import { enrollmentSchema, type EnrollmentInput } from "@/features/enrollment/schema";
import type {
  AdminCourse,
  AdminCourseInput,
  AdminEvent,
  AdminInquiry,
  AdminRegistration,
  AdminTrainer,
  StudentEnrollment,
} from "@/lib/api/client";
import { assignableRoles, can, removableRoles } from "@/lib/auth/permissions";
import { features } from "@/lib/features";

import type { StoredAdminCourse } from "./admin-courses";
import type { StoredAdminEvent } from "./admin-events";
import { trainerName } from "@/lib/api/client";
import type { StoredAdminTrainer } from "./admin-trainers";
import { seedAdminRegistrations } from "./admin-registrations";
import { COURSE_STORE, readCourses, writeCourses } from "./courses-store";
import { phase2Handlers } from "./phase2";
import {
  attendanceRate,
  attendanceTally,
  confirmRefusal,
  courseInUse,
  loadBatches,
  releasePayments,
  trainerStore,
  view,
} from "./phase2/batches-store";
import { restorePaidSeat } from "./phase2/checkout-store";
import { openEnrollmentOrder, settleDueOrders } from "./phase2/checkout";
import {
  oneAtATime,
  oneSeatChangeAtATime,
  ordersStore,
  type StoredOrder,
} from "./phase2/checkout-store";
import { reservedCodes } from "./phase2/published";
import { publicSeatFields } from "./phase2/public-seats";
import { REGISTRATION_STORE, readRegistrations, writeRegistrations } from "./registrations-store";
import { cancelInvitation, findTrainerAccount } from "./phase2/invitations";
import { TRAINER_STORE, readTrainers, writeTrainers } from "./trainers-store";
import {
  STAFF_STORE,
  fetchStaffAccounts,
  findStaffAccount,
  forbidden,
  hasActiveSession,
  hasSession,
  invalid,
  isDeletedStaffEmail,
  mockUser,
  sessionEmail,
  sessionExpired,
  staffRole,
  studentUser,
  unauthorized,
  wantsStaffList,
} from "./session";
import { mockStore } from "./phase2/store";
import { changeStore } from "./shared-read";
import { publicStaffUser } from "./staff";

const ok = (status = 200) => HttpResponse.json(null, { status });

const UPLOAD_STORE = "/dev/mock-uploads";

/** Presigned-upload stand-in: same rules as the photo picker (JPEG, PNG or WebP up to 2 MB). */
async function presignPhoto(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    contentType?: string;
    size?: number;
  } | null;
  if (photoProblem({ type: body?.contentType ?? "", size: body?.size ?? Infinity })) {
    return HttpResponse.json({ code: "photo_invalid" }, { status: 400 });
  }
  const url = `${UPLOAD_STORE}/${crypto.randomUUID()}`;
  return HttpResponse.json({ uploadUrl: url, photoUrl: url });
}

/*
 * Session (T4.4). The real API sets httpOnly cookies; MSW can only mock cookies that JavaScript
 * can read, so in mock mode they are plain cookies. aa_access is short-lived (60 s here, 15 min
 * for real) so the refresh path runs in dev; aa_refresh holds the email for /auth/me and lasts
 * at most 7 days, so everyone has to sign in again every week.
 * Staff emails get the role of their account in mocks/staff.ts; any other email is a student.
 */
function sessionCookies(email: string, maxAge = { access: 60, refresh: 604800 }) {
  const h = new Headers();
  h.append("Set-Cookie", `aa_access=1; Path=/; Max-Age=${maxAge.access}; SameSite=Lax`);
  h.append(
    "Set-Cookie",
    `aa_refresh=${encodeURIComponent(email)}; Path=/; Max-Age=${maxAge.refresh}; SameSite=Lax`,
  );
  return h;
}

// Saved profile for enrolled students (T4.7 GET/PATCH /api/v1/auth/me); fake data only.
const mockProfile = (email: string) => ({
  studentId: studentUser(email).id,
  name: studentUser(email).name,
  email,
  phone: "012-000-042",
  organization: "Example Co., Ltd",
  position: "Operations Manager",
});
const profileEdits = new Map<string, ReturnType<typeof mockProfile>>();
const currentProfile = (email: string) => profileEdits.get(email) ?? mockProfile(email);

// The picture of each student account, by email.
const profilePhotos = mockStore<Record<string, string>>("profile-photos", {});

// Fake enrollments covering confirmed, pending and cancelled states (T4.7 GET /api/v1/me/enrollments).
const mockEnrollments: StudentEnrollment[] = [
  {
    reference: "ENR-2026-000011",
    courseCode: "AI2602-101",
    courseTitle: "Double Your Productivity With AI",
    category: "AI",
    mode: "in_person",
    startsAt: "2026-12-21T17:30:00+07:00",
    endsAt: "2026-12-24T19:30:00+07:00",
    venue: "Example Business Center, Phnom Penh",
    fee: 25,
    status: "confirmed",
    enrolledAt: "2026-12-17T10:30:00+07:00",
  },
  {
    reference: "ENR-2026-000010",
    courseCode: "HR2701-101",
    courseTitle: "People & Culture Foundations",
    category: "HR",
    mode: "in_person",
    startsAt: "2027-01-16T08:30:00+07:00",
    endsAt: "2027-01-16T16:00:00+07:00",
    venue: "Ann & Associates Academy",
    fee: 30,
    status: "pending",
    enrolledAt: "2026-12-16T14:15:00+07:00",
  },
  {
    reference: "ENR-2026-000006",
    courseCode: "LAW2701-101",
    courseTitle: "Cambodian Company Law Essentials",
    category: "LAW",
    mode: "in_person",
    startsAt: "2027-01-09T08:30:00+07:00",
    endsAt: "2027-01-16T16:00:00+07:00",
    venue: "Ann & Associates Academy",
    fee: 45,
    status: "confirmed",
    enrolledAt: "2026-12-10T09:00:00+07:00",
  },
  {
    reference: "ENR-2026-000003",
    courseCode: "TAX2701-101",
    courseTitle: "Tax Compliance Fundamentals for SMEs",
    category: "TAX",
    mode: "in_person",
    startsAt: "2027-01-23T08:30:00+07:00",
    endsAt: "2027-01-23T16:00:00+07:00",
    venue: "Ann & Associates Academy",
    fee: 35,
    status: "cancelled",
    enrolledAt: "2026-12-02T11:20:00+07:00",
  },
];

/** /api/v1/me/* is for students: 401 signed out, 403 for staff. */
async function studentOnly(cookies: Partial<Record<string, string>>) {
  if (!hasSession(cookies)) return unauthorized();
  return (await mockUser(sessionEmail(cookies))).role === "student" ? null : forbidden();
}

/** Only the paid seat has a link and an amount; a group's belong to the organizer. */
function seatPayment(orders: StoredOrder[], r: AdminRegistration) {
  const order = orders.find((o) => o.enrollments.some((e) => e.reference === r.reference));
  if (!order || order.type === "group") return { payToken: null, totalCents: null };
  const paid = order.reference === r.reference;
  return {
    payToken: paid && !order.closed && r.status === "pending" ? order.payToken : null,
    totalCents: paid ? order.quote.totalCents : 0,
  };
}

/** With batches on, the list is the registrations store, so what staff change shows here. */
async function batchEnrollments(email: string): Promise<StudentEnrollment[]> {
  const ctx = await loadBatches();
  const orders = features.payments ? await ordersStore.read() : [];
  return ctx.registrations
    .filter((r) => r.email === email)
    .toSorted((a, b) => Date.parse(b.enrolledAt) - Date.parse(a.enrolledAt))
    .flatMap((r) => {
      const course = ctx.courses.find((c) => c.code === r.courseCode);
      if (!course) return [];
      const { record, status: batchStatus } = view(ctx, course);
      const joins = r.status === "confirmed" && batchStatus !== "cancelled";
      const { reference, courseCode, courseTitle, category, status, enrolledAt } = r;
      const { mode, startsAt, endsAt, venue, fee } = course;
      return {
        reference,
        courseCode,
        courseTitle,
        category,
        status,
        enrolledAt,
        mode,
        startsAt,
        endsAt,
        venue,
        fee,
        ...seatPayment(orders, r),
        batchStatus,
        meetingUrl: joins ? record.meetingUrl : null,
        sessions: joins
          ? record.sessions.map(({ startsAt, endsAt, topic, location, meetingUrl }) => ({
              startsAt,
              endsAt,
              topic,
              location,
              meetingUrl,
            }))
          : [],
      };
    });
}

/** Enrollments made through the form in this dev session (the fixed list above covers the seed). */
async function newEnrollments(email: string): Promise<StudentEnrollment[]> {
  const seeded = new Set(seedAdminRegistrations.map((r) => r.reference));
  if (features.payments) await settleDueOrders();
  const orders = features.payments ? await ordersStore.read() : [];
  return (await readRegistrations()).flatMap((r) => {
    const course = courses.find((c) => c.code === r.courseCode);
    if (seeded.has(r.reference) || r.email !== email || !course) return [];
    const { mode, startsAt, endsAt, venue, fee } = course;
    const { reference, courseCode, courseTitle, category, status, enrolledAt } = r;
    return {
      ...seatPayment(orders, r),
      reference,
      courseCode,
      courseTitle,
      category,
      status,
      enrolledAt,
      mode,
      startsAt,
      endsAt,
      venue,
      fee,
    };
  });
}

/*
 * Auth mocks (T4.3). Login: password "password123" works for any email, except
 * unverified@example.com (403 email_not_verified) and locked@example.com (429).
 * Verify and reset: token "expired" fails. Any email @fail.example.com gives a 500.
 * Register, resend and forgot always answer the same way, so they reveal no accounts.
 */
const authHandlers = [
  http.get("/api/v1/auth/me", async ({ cookies }) => {
    if (!(await hasActiveSession(cookies))) return unauthorized();
    const email = sessionEmail(cookies);
    const user = await mockUser(email);
    return HttpResponse.json({
      user:
        user.role === "student"
          ? { ...user, photoUrl: (await profilePhotos.read())[email] ?? null }
          : user,
      ...(user.role === "student" && { profile: currentProfile(email) }),
    });
  }),
  // No roles from the database: lib/auth/permissions.ts keeps its own table.
  http.get("/api/v1/roles", () => HttpResponse.json({ data: [] })),
  http.post("/api/v1/auth/refresh", ({ cookies }) =>
    cookies.aa_refresh
      ? HttpResponse.json(null, { headers: sessionCookies(decodeURIComponent(cookies.aa_refresh)) })
      : HttpResponse.json({ code: "unauthorized" }, { status: 401 }),
  ),
  http.post("/api/v1/auth/logout", () =>
    HttpResponse.json(null, { headers: sessionCookies("", { access: 0, refresh: 0 }) }),
  ),
  http.patch("/api/v1/auth/me", async ({ request, cookies }) => {
    const denied = await studentOnly(cookies);
    if (denied) return denied;
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as ProfileInput | null;
    const bad = await invalid(profileInputSchema, request);
    if (bad) return bad;
    if (!body) return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
    await delay(500);
    const email = sessionEmail(cookies);
    if (email === "profilefail@example.com") return ok(500);
    const base = currentProfile(email);
    const updated = {
      ...base,
      name: body.name.trim(),
      phone: body.phone.trim(),
      organization: body.organization.trim(),
      position: body.position.trim(),
    };
    profileEdits.set(email, updated);
    return HttpResponse.json({ profile: updated });
  }),
  http.post(
    "/api/v1/uploads/profile-photo",
    async ({ request, cookies }) => (await studentOnly(cookies)) ?? presignPhoto(request),
  ),
  http.put("/api/v1/me/photo", async ({ request, cookies }) => {
    const denied = await studentOnly(cookies);
    if (denied) return denied;
    const body = (await request.json().catch(() => null)) as { photoUrl?: unknown } | null;
    const photoUrl = body?.photoUrl;
    // shortcut: any uploaded file passes; the API only takes one this student uploaded as a picture.
    const uploaded = typeof photoUrl === "string" && photoUrl.startsWith(`${UPLOAD_STORE}/`);
    if (photoUrl !== null && !uploaded)
      return HttpResponse.json({ code: "photo_invalid" }, { status: 400 });
    const photos = await profilePhotos.read();
    const email = sessionEmail(cookies);
    if (photoUrl === null) delete photos[email];
    else photos[email] = photoUrl as string;
    await profilePhotos.write(photos);
    return HttpResponse.json({ photoUrl });
  }),
  http.get("/api/v1/me/enrollments", async ({ cookies }) => {
    const denied = await studentOnly(cookies);
    if (denied) return denied;
    await delay(300);
    const email = sessionEmail(cookies);
    if (email === "profilefail@example.com") return ok(500);
    if (email === "empty@example.com") return HttpResponse.json({ enrollments: [] });
    return HttpResponse.json({
      enrollments: features.trainerPortal
        ? await batchEnrollments(email)
        : [...(await newEnrollments(email)), ...mockEnrollments],
    });
  }),
  // T4.9: 6-digit email OTP (D6). Any email gets a code; "000000" is wrong, "111111" expired,
  // "999999" too many tries; "123456" links 2 guest enrollments (0 for empty@example.com).
  // rate@example.com gets 429 too_many_requests and linkfail@example.com a 500.
  http.post("/api/v1/me/link-enrollments/request", async ({ cookies }) => {
    const denied = await studentOnly(cookies);
    if (denied) return denied;
    await delay(600);
    const email = sessionEmail(cookies);
    if (email === "linkfail@example.com") return ok(500);
    if (email === "rate@example.com")
      return HttpResponse.json({ code: "too_many_requests" }, { status: 429 });
    return HttpResponse.json({ sentTo: email, expiresInSeconds: 600 });
  }),
  http.post("/api/v1/me/link-enrollments/confirm", async ({ request, cookies }) => {
    const denied = await studentOnly(cookies);
    if (denied) return denied;
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as OtpInput | null;
    const bad = await invalid(otpSchema, request);
    if (bad) return bad;
    if (!body) return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
    await delay(600);
    const email = sessionEmail(cookies);
    if (email === "linkfail@example.com") return ok(500);
    if (body.code === "999999")
      return HttpResponse.json({ code: "too_many_attempts" }, { status: 429 });
    if (body.code === "111111") return HttpResponse.json({ code: "otp_expired" }, { status: 400 });
    if (body.code === "123456")
      return HttpResponse.json({ linked: email === "empty@example.com" ? 0 : 2 });
    return HttpResponse.json({ code: "otp_invalid" }, { status: 400 });
  }),
  http.post("/api/v1/auth/login", async ({ request }) => {
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as { email?: string; password?: string } | null;
    const bad = await invalid(loginSchema.omit({ remember: true }), request);
    if (bad) return bad;
    await delay(500);
    if (body?.email?.endsWith("@fail.example.com")) return ok(500);
    if (body?.email === "locked@example.com")
      return HttpResponse.json({ code: "too_many_attempts" }, { status: 429 });
    // D57: Super Admin is merged into Administrator, so `superadmin@example.com` is gone and
    // must not fall through to the mock student account (same name as the admin).
    if (body?.email === "superadmin@example.com")
      return HttpResponse.json({ code: "invalid_credentials" }, { status: 401 });
    if (await isDeletedStaffEmail(body?.email ?? ""))
      return HttpResponse.json({ code: "invalid_credentials" }, { status: 401 });
    const staff = await findStaffAccount(body?.email ?? "");
    const expectedPassword = staff?.password ?? "password123";
    if (body?.password !== expectedPassword)
      return HttpResponse.json({ code: "invalid_credentials" }, { status: 401 });
    if (body.email === "unverified@example.com")
      return HttpResponse.json({ code: "email_not_verified" }, { status: 403 });
    return HttpResponse.json(
      {
        user: staff
          ? { id: staff.id, name: staff.name, email: staff.email, role: staff.role }
          : studentUser(body.email!),
      },
      { headers: sessionCookies(body.email!) },
    );
  }),
  http.post("/api/v1/auth/register", async ({ request }) => {
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as { email?: string } | null;
    const bad = await invalid(registerRequestSchema, request);
    if (bad) return bad;
    await delay(600);
    return ok(body?.email?.endsWith("@fail.example.com") ? 500 : 202);
  }),
  ...["/api/v1/auth/verify-email", "/api/v1/auth/reset-password"].map((path) =>
    http.post(path, async ({ request }) => {
      const body = (await request.json().catch(() => null)) as { token?: string } | null;
      await delay(500);
      return body?.token && body.token !== "expired"
        ? ok()
        : HttpResponse.json({ code: "token_invalid" }, { status: 400 });
    }),
  ),
  ...["/api/v1/auth/resend-verification", "/api/v1/auth/forgot-password"].map((path) =>
    http.post(path, async ({ request }) => {
      const body = (await request.json().catch(() => null)) as { email?: string } | null;
      await delay(500);
      return ok(body?.email?.endsWith("@fail.example.com") ? 500 : 202);
    }),
  ),
  // Change password for a signed-in staff account. Wrong current password fails cleanly;
  // "@fail.example.com" simulates a server error. The new password is saved in the mock store.
  http.post("/api/v1/auth/change-password", async ({ request, cookies }) => {
    if (!hasSession(cookies)) return unauthorized();
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as { currentPassword?: string; newPassword?: string } | null;
    const bad = await invalid(changePasswordSchema, request);
    if (bad) return bad;
    if (!body?.currentPassword || !body.newPassword)
      return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
    await delay(500);
    const email = sessionEmail(cookies);
    if (email.endsWith("@fail.example.com")) return ok(500);
    const staff = await findStaffAccount(email);
    const expectedPassword = staff?.password ?? "password123";
    if (body.currentPassword !== expectedPassword) {
      return HttpResponse.json(
        { errors: { currentPassword: "currentPasswordInvalid" } },
        { status: 400 },
      );
    }
    if (staff) {
      await changeStore(STAFF_STORE, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: body.newPassword }),
      });
    }
    return ok();
  }),
];

// Admin staff accounts (T5.2): accounts.manage only, limited to the roles the caller may manage.
const adminUsersHandlers = [
  http.get("/api/v1/users", async ({ cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "accounts.manage")) return forbidden();
    await delay(300);
    const accounts = await fetchStaffAccounts();
    return HttpResponse.json({ users: accounts.map(publicStaffUser) });
  }),
  http.post("/api/v1/users", async ({ request, cookies }) => {
    if (!(await hasActiveSession(cookies))) return unauthorized();
    const me = await mockUser(sessionEmail(cookies));
    if (!can(me.role, "accounts.manage")) return forbidden();
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as CreateStaffInput | null;
    const bad = await invalid(createStaffSchema, request);
    if (bad) return bad;
    if (!body) return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
    if (!assignableRoles(me.role).includes(body.role)) return roleNotAllowed();
    await delay(500);
    const response = await changeStore(STAFF_STORE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await response.json().catch(() => null)) as {
      user?: ReturnType<typeof publicStaffUser>;
      code?: string;
    } | null;
    if (response.status === 409 && data?.code === "email_taken")
      return HttpResponse.json({ code: "email_taken" }, { status: 409 });
    if (!response.ok || !data?.user)
      return HttpResponse.json({ code: "server_error" }, { status: 500 });
    return HttpResponse.json({ user: data.user }, { status: 201 });
  }),
  http.delete("/api/v1/users/:id", async ({ params, cookies }) => {
    if (!(await hasActiveSession(cookies))) return unauthorized();
    const me = await mockUser(sessionEmail(cookies));
    if (!can(me.role, "accounts.manage")) return forbidden();
    const id = String(params.id);
    if (id === me.id) return HttpResponse.json({ code: "cannot_delete_self" }, { status: 409 });
    const target = (await fetchStaffAccounts()).find((account) => account.id === id);
    if (target && !removableRoles(me.role).includes(target.role)) return roleNotAllowed();
    await delay(400);
    const response = await changeStore(
      STAFF_STORE,
      {
        method: "DELETE",
      },
      `?id=${encodeURIComponent(id)}`,
    );
    const data = (await response.json().catch(() => null)) as { code?: string } | null;
    if (response.status === 404 && data?.code === "user_not_found")
      return HttpResponse.json({ code: "user_not_found" }, { status: 404 });
    if (!response.ok) return HttpResponse.json({ code: "server_error" }, { status: 500 });
    return ok();
  }),
];

/*
 * Admin courses and webinars (T5.4, draft for T5.3). Admins and Coordinators read, create and
 * edit drafts; only Admins publish, archive, delete or edit published courses (D4). Codes come
 * from nextCourseCode; deleted courses stay in the store so their codes stay reserved (D1).
 * Published codes never change, so category, level and part are locked once published.
 */
const roleNotAllowed = () => HttpResponse.json({ code: "role_not_allowed" }, { status: 403 });
const courseNotFound = () => HttpResponse.json({ code: "course_not_found" }, { status: 404 });

function publicCourse(course: StoredAdminCourse): AdminCourse {
  const copy = { ...course };
  delete copy.deleted;
  return copy;
}
const startYear = (iso: string) => Number(isoToLocalInput(iso).slice(0, 4));
const sameIdentity = (a: AdminCourseInput | AdminCourse, b: AdminCourse) =>
  a.category === b.category && a.level === b.level && a.part === b.part;

/** Applies one change to a stored course and saves it; `change` may answer with an error. */
async function updateCourse(
  id: string,
  change: (course: StoredAdminCourse, all: StoredAdminCourse[]) => Response | StoredAdminCourse,
) {
  const all = await readCourses();
  const index = all.findIndex((course) => course.id === id && !course.deleted);
  if (index === -1) return courseNotFound();
  const result = change(all[index], all);
  if (result instanceof Response) return result;
  all[index] = { ...result, updatedAt: new Date().toISOString() };
  await writeCourses(all);
  return HttpResponse.json({ course: publicCourse(all[index]) });
}

const adminCoursesHandlers = [
  http.get("/api/v1/courses", async ({ cookies }) => {
    if (!(await wantsStaffList(cookies, "academy.manage"))) return;
    await delay(300);
    const courses = (await readCourses())
      .filter((course) => !course.deleted)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map(publicCourse);
    return HttpResponse.json({ courses });
  }),
  // Registered before /:id so "code-preview" is not read as a course id.
  http.get("/api/v1/courses/code-preview", async ({ request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    const params = new URL(request.url).searchParams;
    const category = params.get("category") as CourseCategory;
    const level = params.get("level") as CourseLevel;
    const year = Number(params.get("year"));
    const part = params.get("part") ? Number(params.get("part")) : null;
    if (
      !COURSE_CATEGORIES.includes(category) ||
      !COURSE_LEVELS.includes(level) ||
      !Number.isInteger(year) ||
      year < 2000 ||
      year > 2099
    ) {
      return HttpResponse.json({ code: "invalid_query" }, { status: 400 });
    }
    const existingCodes = await reservedCodes();
    return HttpResponse.json({
      code: nextCourseCode({ existingCodes, category, level, part, year }),
    });
  }),
  http.get("/api/v1/courses/:id", async ({ params, cookies }) => {
    if (!(await wantsStaffList(cookies, "academy.manage"))) return;
    await delay(250);
    const course = (await readCourses()).find((c) => c.id === params.id && !c.deleted);
    return course ? HttpResponse.json({ course: publicCourse(course) }) : courseNotFound();
  }),
  http.post("/api/v1/courses", async ({ request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as AdminCourseInput | null;
    const bad = await invalid(courseRequestSchema, request);
    if (bad) return bad;
    if (!body) return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
    await delay(500);
    const all = await readCourses();
    const now = new Date().toISOString();
    // Next number after the highest existing id (ids are never reused, so not all.length + 1).
    const nextId = Math.max(0, ...all.map((c) => Number(c.id.slice(-5)) || 0)) + 1;
    const course: StoredAdminCourse = {
      ...body,
      id: `crs-2026-${String(nextId).padStart(5, "0")}`,
      code: nextCourseCode({
        existingCodes: await reservedCodes(),
        category: body.category,
        level: body.level,
        part: body.part,
        year: startYear(body.startsAt),
      }),
      status: "draft",
      createdAt: now,
      updatedAt: now,
    };
    await writeCourses([...all, course]);
    return HttpResponse.json({ course: publicCourse(course) }, { status: 201 });
  }),
  http.patch("/api/v1/courses/:id", async ({ params, request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as AdminCourseInput | null;
    const bad = await invalid(courseRequestSchema, request);
    if (bad) return bad;
    if (!body) return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
    await delay(500);
    const existingCodes = await reservedCodes();
    return updateCourse(String(params.id), (course) => {
      if (!canEditCourse(role, course.status)) return forbidden();
      if (course.status !== "draft" && !sameIdentity(body, course)) {
        return HttpResponse.json({ code: "code_locked" }, { status: 409 });
      }
      const identityChanged =
        !sameIdentity(body, course) || startYear(body.startsAt) !== startYear(course.startsAt);
      // A draft whose category, level, part or start year changes gets a new code; the old
      // one stays reserved because it is never handed out again.
      const code =
        course.status === "draft" && identityChanged
          ? nextCourseCode({
              existingCodes,
              category: body.category,
              level: body.level,
              part: body.part,
              year: startYear(body.startsAt),
            })
          : course.code;
      return { ...course, ...body, code };
    });
  }),
  http.post("/api/v1/courses/:id/publish", async ({ params, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "courses.publish")) return forbidden();
    await delay(400);
    return updateCourse(String(params.id), (course) =>
      canPublishCourse(role, course.status)
        ? { ...course, status: "published" }
        : HttpResponse.json({ code: "invalid_status" }, { status: 409 }),
    );
  }),
  http.post("/api/v1/courses/:id/archive", async ({ params, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "courses.publish")) return forbidden();
    await delay(400);
    return updateCourse(String(params.id), (course) =>
      canArchiveCourse(role, course.status)
        ? { ...course, status: "archived" }
        : HttpResponse.json({ code: "invalid_status" }, { status: 409 }),
    );
  }),
  http.delete("/api/v1/courses/:id", async ({ params, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "courses.publish")) return forbidden();
    await delay(400);
    const all = await readCourses();
    const course = all.find((c) => c.id === params.id && !c.deleted);
    if (!course) return courseNotFound();
    if (await courseInUse(course.id)) {
      return HttpResponse.json({ code: "course_in_use" }, { status: 409 });
    }
    course.deleted = true;
    await writeCourses(all);
    return ok();
  }),
];

/*
 * Admin trainers (T5.5 draft). Admins and Coordinators manage trainers (PLAN permissions).
 * TRN- IDs are generated on create and stay reserved after a delete. A trainer who is still
 * assigned to a course cannot be deleted (409 trainer_in_use). Photo uploads get a presigned-
 * style URL on the dev-only /dev/mock-uploads route instead of R2/S3.
 */
const trainerNotFound = () => HttpResponse.json({ code: "trainer_not_found" }, { status: 404 });

function publicTrainer(trainer: StoredAdminTrainer): AdminTrainer {
  const copy: Partial<Pick<StoredAdminTrainer, "name" | "deleted">> & AdminTrainer = { ...trainer };
  delete copy.deleted;
  delete copy.name;
  return copy;
}

const adminTrainersHandlers = [
  http.get("/api/v1/trainers", async ({ cookies }) => {
    if (!(await wantsStaffList(cookies, "academy.manage"))) return;
    await delay(300);
    const trainers = (await readTrainers())
      .filter((trainer) => !trainer.deleted)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(publicTrainer);
    return HttpResponse.json({ trainers });
  }),
  http.get("/api/v1/trainers/:id", async ({ params, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(250);
    const trainer = (await readTrainers()).find((t) => t.id === params.id && !t.deleted);
    return trainer ? HttpResponse.json({ trainer: publicTrainer(trainer) }) : trainerNotFound();
  }),
  http.post("/api/v1/trainers", async ({ request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as TrainerRequestInput | null;
    const bad = await invalid(trainerRequestSchema, request);
    if (bad) return bad;
    if (!body) return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
    await delay(500);
    const all = await readTrainers();
    const now = new Date().toISOString();
    const trainer: StoredAdminTrainer = {
      ...body,
      id: nextTrainerId(
        all.map((t) => t.id),
        new Date().getFullYear(),
      ),
      trainerCode: "",
      name: trainerName(body),
      status: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    };
    trainer.trainerCode = trainer.id;
    await writeTrainers([...all, trainer]);
    return HttpResponse.json({ trainer: publicTrainer(trainer) }, { status: 201 });
  }),
  http.patch("/api/v1/trainers/:id", async ({ params, request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as TrainerRequestInput | null;
    const bad = await invalid(trainerRequestSchema, request);
    if (bad) return bad;
    if (!body) return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
    await delay(500);
    const all = await readTrainers();
    const index = all.findIndex((t) => t.id === params.id && !t.deleted);
    if (index === -1) return trainerNotFound();
    all[index] = {
      ...all[index],
      ...body,
      name: trainerName(body),
      updatedAt: new Date().toISOString(),
    };
    await writeTrainers(all);
    return HttpResponse.json({ trainer: publicTrainer(all[index]) });
  }),
  http.delete("/api/v1/trainers/:id", async ({ params, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(400);
    const all = await readTrainers();
    const trainer = all.find((t) => t.id === params.id && !t.deleted);
    if (!trainer) return trainerNotFound();
    if (features.trainerPortal && (await findTrainerAccount(trainer.name)))
      return HttpResponse.json({ code: "trainer_has_account" }, { status: 409 });
    const records = features.trainerPortal ? await trainerStore.read() : [];
    const courses = (await readCourses()).filter(
      (course) =>
        !course.deleted &&
        (course.trainerId === trainer.id ||
          records.some((r) => r.id === course.id && r.assistantIds.includes(trainer.id))),
    );
    if (courses.length > 0) {
      return HttpResponse.json(
        { code: "trainer_in_use", courses: courses.map((course) => course.code) },
        { status: 409 },
      );
    }
    trainer.deleted = true;
    await writeTrainers(all);
    if (features.trainerPortal) await cancelInvitation(trainer.id);
    return ok();
  }),
  http.post("/api/v1/uploads/trainer-photo", async ({ request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    return presignPhoto(request);
  }),
];

/*
 * Admin registrations (T5.6 draft). Admins and Coordinators view, filter and confirm or cancel
 * registrations. Filters arrive as query params, newest first. One course code = one offering.
 */
const registrationNotFound = () =>
  HttpResponse.json({ code: "registration_not_found" }, { status: 404 });

const adminRegistrationsHandlers = [
  http.get("/api/v1/enrollments", async ({ request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(300);
    const filters = parseRegistrationFilters(new URL(request.url).searchParams);
    const registrations = (await readRegistrations())
      .filter((r) => matchesRegistrationFilters(r, filters))
      .sort((a, b) => Date.parse(b.enrolledAt) - Date.parse(a.enrolledAt));
    return HttpResponse.json({ registrations });
  }),
  http.get("/api/v1/enrollments/:reference", async ({ params, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(250);
    const registration = (await readRegistrations()).find((r) => r.reference === params.reference);
    return registration ? HttpResponse.json({ registration }) : registrationNotFound();
  }),
  http.patch("/api/v1/enrollments/:reference", async ({ params, request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    const body = (await request.json().catch(() => null)) as { status?: string } | null;
    if (body?.status !== "confirmed" && body?.status !== "cancelled") {
      return HttpResponse.json({ errors: { status: "statusInvalid" } }, { status: 400 });
    }
    await delay(400);
    const next = body.status;
    return oneSeatChangeAtATime(async () => {
      const before = (await readRegistrations()).find((r) => r.reference === params.reference);
      if (!before) return registrationNotFound();
      if (!canSetRegistrationStatus(before.status, next)) {
        return HttpResponse.json({ code: "invalid_status" }, { status: 409 });
      }
      const refusal = next === "confirmed" && (await confirmRefusal(before));
      if (refusal) return HttpResponse.json({ code: refusal }, { status: 409 });
      if (next === "cancelled" && features.payments) {
        await releasePayments(new Set([before.reference]));
      }
      return oneAtATime(async () => {
        // Read again: both of these may have changed this registration or others.
        const all = await readRegistrations();
        const registration = all.find((r) => r.reference === before.reference)!;
        registration.status = next;
        registration.updatedAt = new Date().toISOString();
        await writeRegistrations(all);
        if (next === "confirmed" && features.payments)
          await restorePaidSeat(registration.reference);
        return HttpResponse.json({ registration });
      });
    });
  }),
];

/*
 * Admin students (T5.7 draft). Built from the registration store, so a status change made on
 * a registration shows in the student's history straight away.
 */
const adminStudentsHandlers = [
  http.get("/api/v1/students", async ({ cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(300);
    return HttpResponse.json({ students: studentsFromRegistrations(await readRegistrations()) });
  }),
  http.get("/api/v1/students/:studentId", async ({ params, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(250);
    const registrations = await readRegistrations();
    const student = studentsFromRegistrations(registrations).find(
      (s) => s.studentId === params.studentId,
    );
    if (!student) return HttpResponse.json({ code: "student_not_found" }, { status: 404 });
    const enrollments = studentEnrollments(registrations, student.studentId);
    if (!features.trainerPortal) return HttpResponse.json({ student, enrollments });
    const batches = await loadBatches();
    return HttpResponse.json({
      student,
      enrollments: enrollments.map((e) => {
        const course = batches.courses.find((c) => c.code === e.courseCode);
        return {
          ...e,
          attendanceRate:
            course && e.status === "confirmed"
              ? attendanceRate(attendanceTally(view(batches, course), [e.reference]))
              : null,
        };
      }),
    });
  }),
];

/*
 * Admin events (T5.8a draft). Admins and Coordinators create, edit and delete events. The slug
 * is made once on create and kept after edits; soft-deleted events keep their slug reserved.
 */
const EVENT_STORE = "/dev/mock-events";
const eventNotFound = () => HttpResponse.json({ code: "event_not_found" }, { status: 404 });

async function readEvents(): Promise<StoredAdminEvent[]> {
  const response = await fetch(EVENT_STORE, { cache: "no-store" });
  if (!response.ok) throw new Error("mock event store unavailable");
  return ((await response.json()) as { events: StoredAdminEvent[] }).events;
}

async function writeEvents(events: StoredAdminEvent[]) {
  const response = await fetch(EVENT_STORE, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ events }),
  });
  if (!response.ok) throw new Error("mock event store unavailable");
}

function publicEvent(event: StoredAdminEvent): AdminEvent {
  const copy = { ...event };
  delete copy.deleted;
  return copy;
}

const adminEventsHandlers = [
  http.get("/api/v1/events", async ({ cookies }) => {
    if (!(await wantsStaffList(cookies, "academy.manage"))) return;
    await delay(300);
    const events = (await readEvents())
      .filter((e) => !e.deleted)
      .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt))
      .map(publicEvent);
    return HttpResponse.json({ events });
  }),
  http.get("/api/v1/events/:id", async ({ params, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(250);
    const event = (await readEvents()).find((e) => e.id === params.id && !e.deleted);
    return event ? HttpResponse.json({ event: publicEvent(event) }) : eventNotFound();
  }),
  http.post("/api/v1/events", async ({ request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as EventRequestInput | null;
    const bad = await invalid(eventRequestSchema, request);
    if (bad) return bad;
    if (!body) return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
    await delay(500);
    const all = await readEvents();
    const input = eventRequestSchema.parse(body);
    const nextId = Math.max(0, ...all.map((e) => Number(e.id.slice(-5)) || 0)) + 1;
    const now = new Date().toISOString();
    const event: StoredAdminEvent = {
      ...input,
      id: `evt-2026-${String(nextId).padStart(5, "0")}`,
      slug: nextEventSlug(
        input.title,
        Number(cambodiaDay(input.startsAt).slice(0, 4)),
        all.map((e) => e.slug),
      ),
      createdAt: now,
      updatedAt: now,
    };
    await writeEvents([...all, event]);
    return HttpResponse.json({ event: publicEvent(event) }, { status: 201 });
  }),
  http.patch("/api/v1/events/:id", async ({ params, request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as EventRequestInput | null;
    const bad = await invalid(eventRequestSchema, request);
    if (bad) return bad;
    if (!body) return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
    await delay(500);
    const all = await readEvents();
    const index = all.findIndex((e) => e.id === params.id && !e.deleted);
    if (index === -1) return eventNotFound();
    const event = {
      ...all[index],
      ...eventRequestSchema.parse(body),
      updatedAt: new Date().toISOString(),
    };
    all[index] = event;
    await writeEvents(all);
    return HttpResponse.json({ event: publicEvent(event) });
  }),
  http.delete("/api/v1/events/:id", async ({ params, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(400);
    const all = await readEvents();
    const event = all.find((e) => e.id === params.id && !e.deleted);
    if (!event) return eventNotFound();
    event.deleted = true;
    event.updatedAt = new Date().toISOString();
    await writeEvents(all);
    return ok();
  }),
];

/*
 * Admin inquiries (T5.8b draft). Admins and Coordinators read and close/reopen contact inquiries.
 */
const INQUIRY_STORE = "/dev/mock-inquiries";
const inquiryNotFound = () => HttpResponse.json({ code: "inquiry_not_found" }, { status: 404 });

async function readInquiries(): Promise<AdminInquiry[]> {
  const response = await fetch(INQUIRY_STORE, { cache: "no-store" });
  if (!response.ok) throw new Error("mock inquiry store unavailable");
  return ((await response.json()) as { inquiries: AdminInquiry[] }).inquiries;
}

async function writeInquiries(inquiries: AdminInquiry[]) {
  const response = await fetch(INQUIRY_STORE, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ inquiries }),
  });
  if (!response.ok) throw new Error("mock inquiry store unavailable");
}

const adminInquiriesHandlers = [
  http.get("/api/v1/inquiries", async ({ request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(300);
    const filters = parseInquiryFilters(new URL(request.url).searchParams);
    const inquiries = (await readInquiries())
      .filter((i) => matchesInquiryFilters(i, filters))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    return HttpResponse.json({ inquiries });
  }),
  http.get("/api/v1/inquiries/:id", async ({ params, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(250);
    const inquiry = (await readInquiries()).find((i) => i.id === params.id);
    return inquiry ? HttpResponse.json({ inquiry }) : inquiryNotFound();
  }),
  http.patch("/api/v1/inquiries/:id", async ({ params, request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    const body = (await request.json().catch(() => null)) as { status?: string } | null;
    const next = body?.status as InquiryStatus;
    if (!INQUIRY_STATUSES.includes(next)) {
      return HttpResponse.json({ errors: { status: "statusInvalid" } }, { status: 400 });
    }
    await delay(350);
    const all = await readInquiries();
    const inquiry = all.find((i) => i.id === params.id);
    if (!inquiry) return inquiryNotFound();
    if (!canSetInquiryStatus(inquiry.status, next)) {
      return HttpResponse.json({ code: "invalid_status" }, { status: 409 });
    }
    const now = new Date().toISOString();
    inquiry.status = next;
    inquiry.updatedAt = now;
    inquiry.closedAt = next === "closed" ? now : null;
    await writeInquiries(all);
    return HttpResponse.json({ inquiry });
  }),
];

/*
 * Admin reports (T5.10 draft). Computed from the shared mock course and registration stores,
 * so status or course changes reflect in reports straight away.
 */
const adminReportsHandlers = [
  http.get("/api/v1/reports", async ({ request, cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(300);
    const filters = parseReportFilters(new URL(request.url).searchParams);
    const [allCourses, allRegistrations] = await Promise.all([readCourses(), readRegistrations()]);
    return HttpResponse.json(
      buildAdminReport({ courses: allCourses, registrations: allRegistrations, filters }),
    );
  }),
];

/*
 * Admin dashboard (T5.11 draft). Computed from the shared mock course and registration stores,
 * so status or course changes reflect on the dashboard straight away.
 */
const adminDashboardHandlers = [
  http.get("/api/v1/dashboard", async ({ cookies }) => {
    const role = await staffRole(cookies);
    if (role === "signed_out") return unauthorized();
    if (!can(role, "academy.manage")) return forbidden();
    await delay(300);
    const [allCourses, allRegistrations] = await Promise.all([readCourses(), readRegistrations()]);
    return HttpResponse.json(
      buildAdminDashboard({
        courses: allCourses,
        registrations: allRegistrations,
        now: new Date().toISOString(),
      }),
    );
  }),
];

/*
 * Public content for Home (T2.4b draft): events, trainers and the featured course read the
 * same dev mock stores as the admin screens, so admin edits show on the public site too.
 */
const publicContentHandlers = [
  http.get("/api/v1/events", async ({ cookies }) => {
    if (sessionExpired(cookies)) return unauthorized();
    await delay(250);
    const now = Date.now();
    const events = (await readEvents())
      .filter((e) => !e.deleted)
      .toSorted((a, b) => {
        const aUpcoming = Date.parse(a.startsAt) >= now;
        const bUpcoming = Date.parse(b.startsAt) >= now;
        if (aUpcoming !== bUpcoming) return aUpcoming ? -1 : 1;
        return aUpcoming
          ? Date.parse(a.startsAt) - Date.parse(b.startsAt)
          : Date.parse(b.startsAt) - Date.parse(a.startsAt);
      })
      .map(({ slug, title, category, type, startsAt, endsAt, venue, summary, description }) => ({
        slug,
        title,
        category,
        type,
        startsAt,
        endsAt,
        venue,
        summary,
        description,
      }));
    return HttpResponse.json({ events });
  }),
  http.get("/api/v1/trainers", async ({ cookies }) => {
    if (sessionExpired(cookies)) return unauthorized();
    await delay(250);
    const trainers = (await readTrainers())
      .filter((t) => !t.deleted)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(({ id, firstName, lastName, category, headline, role, expertise, photoUrl }) => ({
        id,
        firstName,
        lastName,
        category,
        headline,
        role,
        expertise,
        photoUrl,
      }));
    return HttpResponse.json({ trainers });
  }),
  http.get("/api/v1/courses", async ({ request }) => {
    // Other queries are answered by phase2/course-prices.ts.
    if (new URL(request.url).searchParams.get("featured") !== "true") return;
    await delay(250);
    const published = (await readCourses())
      .filter((course) => !course.deleted && course.status === "published")
      .toSorted((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
    const selected = [
      published.find((course) => course.code === "AI2602-101") ?? published[0],
    ].filter((course) => course !== undefined);
    return HttpResponse.json({
      courses: selected.map(({ code, title }) => ({ code, title })),
    });
  }),
];

// Let the dev-only mock stores reach the Next server; MSW leaves them alone.
const mockStoreHandlers = [
  http.get(TRAINER_STORE, () => passthrough()),
  http.put(TRAINER_STORE, () => passthrough()),
  http.get(`${UPLOAD_STORE}/:key`, () => passthrough()),
  http.put(`${UPLOAD_STORE}/:key`, () => passthrough()),
  http.get(STAFF_STORE, () => passthrough()),
  http.post(STAFF_STORE, () => passthrough()),
  http.delete(STAFF_STORE, () => passthrough()),
  http.get(COURSE_STORE, () => passthrough()),
  http.put(COURSE_STORE, () => passthrough()),
  http.get(REGISTRATION_STORE, () => passthrough()),
  http.put(REGISTRATION_STORE, () => passthrough()),
  http.get(EVENT_STORE, () => passthrough()),
  http.put(EVENT_STORE, () => passthrough()),
  http.get(INQUIRY_STORE, () => passthrough()),
  http.put(INQUIRY_STORE, () => passthrough()),
];

export const handlers = [
  ...mockStoreHandlers,
  ...authHandlers,
  ...adminUsersHandlers,
  ...adminCoursesHandlers,
  ...adminTrainersHandlers,
  ...adminRegistrationsHandlers,
  ...adminStudentsHandlers,
  ...adminEventsHandlers,
  ...adminInquiriesHandlers,
  ...adminReportsHandlers,
  ...adminDashboardHandlers,
  ...publicContentHandlers,
  ...phase2Handlers,
  // Enrollment (T4.6): any valid guest or student succeeds unless a test email or batch
  // asks for an error: @fail.example.com 500, full@example.com course_full,
  // duplicate@example.com already_enrolled. Closed batches return registration_closed.
  http.post("/api/v1/enrollments", async ({ request, cookies }) => {
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as EnrollmentInput | null;
    const bad = await invalid(enrollmentSchema, request);
    if (bad) return bad;
    if (!body) return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
    if (sessionExpired(cookies)) return unauthorized();
    if (hasSession(cookies)) {
      const denied = await studentOnly(cookies);
      if (denied) return denied;
    }
    await delay(700);
    if (body.email.endsWith("@fail.example.com")) return ok(500);
    if (body.email === "duplicate@example.com")
      return HttpResponse.json({ code: "already_enrolled" }, { status: 409 });
    if (body.email === "pending@example.com")
      return HttpResponse.json({ code: "payment_pending" }, { status: 409 });
    if (body.email === "full@example.com")
      return HttpResponse.json({ code: "course_full" }, { status: 409 });
    const course = courses.find((c) => c.code === body.courseCode);
    if (!course) return HttpResponse.json({ code: "course_not_found" }, { status: 404 });
    return oneSeatChangeAtATime(async () => {
      let status = course.status;
      if (features.trainerPortal) {
        const ctx = await loadBatches();
        const live = ctx.courses.find((c) => c.code === course.code);
        if (!live) return HttpResponse.json({ code: "course_not_found" }, { status: 404 });
        status = publicSeatFields(ctx, live).status;
        // Only a batch listed as waitlist takes one; the request cannot say it wants to wait.
        if (status === "waitlist" && course.status !== "waitlist")
          return HttpResponse.json({ code: "course_full" }, { status: 409 });
      }
      if (status === "closed")
        return HttpResponse.json({ code: "registration_closed" }, { status: 409 });
      const input = enrollmentSchema.parse(body);
      const all = await readRegistrations();
      const next = (ids: string[]) => Math.max(...ids.map((id) => Number(id.split("-")[2]))) + 1;
      const now = new Date().toISOString();
      const registration: AdminRegistration = {
        ...input,
        reference: `ENR-2026-${String(next(all.map((r) => r.reference))).padStart(6, "0")}`,
        studentId: hasSession(cookies)
          ? studentUser(input.email).id
          : (all.find((r) => r.email === input.email)?.studentId ??
            `STU-2026-${String(next(all.map((r) => r.studentId))).padStart(5, "0")}`),
        status: "pending",
        enrolledAt: now,
        updatedAt: now,
        courseTitle: course.title,
        category: course.category,
        startsAt: course.startsAt,
      };
      // The schema strips it, so it is read from the body.
      const { freeCourseCode } = body as { freeCourseCode?: unknown };
      const order =
        features.payments && status !== "waitlist"
          ? await openEnrollmentOrder(
              registration,
              hasSession(cookies) ? sessionEmail(cookies) : null,
              typeof freeCourseCode === "string" ? freeCourseCode : undefined,
            )
          : null;
      if (order === "free_course_unavailable")
        return HttpResponse.json({ code: order }, { status: 409 });
      // Read again: a free seat may have been added.
      await oneAtATime(async () =>
        writeRegistrations([registration, ...(await readRegistrations())]),
      );
      const { reference, studentId } = registration;
      return HttpResponse.json(
        {
          reference,
          studentId,
          holdUntil: order?.payBy ?? null,
          payToken: order?.payToken ?? null,
          quote: order?.quote ?? null,
          freeReference: order?.enrollments[1]?.reference ?? null,
          status: registration.status,
          paymentStatus: order ? "pending" : "not_required",
        },
        { status: 201 },
      );
    });
  }),
  http.post("/api/v1/inquiries", async ({ request }) => {
    const body = (await request
      .clone()
      .json()
      .catch(() => null)) as (InquiryInput & { locale?: string }) | null;
    const bad = await invalid(inquirySchema, request);
    if (bad) return bad;
    if (!body) return HttpResponse.json({ code: "invalid_body" }, { status: 400 });
    if (body.email.trim().endsWith("@fail.example.com")) {
      return HttpResponse.json({ message: "Mock failure" }, { status: 500 });
    }
    await delay(600);
    const input = inquirySchema.parse(body);
    const all = await readInquiries();
    const nextNum = Math.max(0, ...all.map((i) => Number(i.id.slice(-5)) || 0)) + 1;
    const now = new Date().toISOString();
    const id = `INQ-2026-${String(nextNum).padStart(5, "0")}`;
    const inquiry: AdminInquiry = {
      id,
      name: input.name,
      email: input.email,
      phone: input.phone,
      topic: input.topic,
      message: input.message,
      locale: body.locale === "km" ? "km" : "en",
      status: "open",
      createdAt: now,
      updatedAt: now,
      closedAt: null,
    };
    await writeInquiries([inquiry, ...all]);
    return HttpResponse.json({ id }, { status: 201 });
  }),
];
