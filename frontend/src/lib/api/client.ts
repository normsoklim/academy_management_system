import type { CourseContent } from "@/features/catalog/content";
import type { ProfileInput } from "@/features/account/schema";
import type { CourseCategory, CourseLevel } from "@/features/admin/courses/code";
import type { CourseRequestInput } from "@/features/admin/courses/schema";
import type { EventRequestInput } from "@/features/admin/events/schema";
import type { InquiryStatus, InquiryTopic } from "@/features/admin/inquiries/rules";
import type { AdminDashboard } from "@/features/admin/dashboard/compute";
import type { AdminReport } from "@/features/admin/reports/compute";
import type { TrainerRequestInput } from "@/features/admin/trainers/schema";
import type { CreateStaffInput } from "@/features/admin/users/schema";
import type { ChangePasswordInput, LoginInput, RegisterRequest } from "@/features/auth/schema";
import type { InquiryInput } from "@/features/contact/schema";
import type { EnrollmentInput } from "@/features/enrollment/schema";
import type { BatchStatus, CourseUpdate, EnrollmentPaymentStatus, Quote } from "@/lib/api/phase2";
import type { Role, StaffRole } from "@/lib/auth/permissions";
import { isProtectedPath, loginUrl } from "@/lib/auth/routes";

// Every fetch goes through here (CLAUDE.md). Types are hand-written until backend/openapi.json exists (pnpm api:types).
export class ApiError extends Error {
  constructor(
    public status: number,
    public body: unknown,
  ) {
    super(`API ${status}`);
  }
}

// Auth flow calls never trigger a refresh: their 401s are answers, not expired sessions.
// Logout does refresh, or an expired access token would leave the user signed in.
const NO_REFRESH = /^\/auth\/(?!(?:me|logout|change-password)$)/;
let refreshing: Promise<boolean> | null = null;

/** One refresh at a time: parallel 401s share it. Only a 401 means signed out; an outage throws. */
function refreshSession() {
  refreshing ??= fetch("/api/v1/auth/refresh", { method: "POST", credentials: "include" })
    .then((r) => {
      if (!r.ok && r.status !== 401) throw new ApiError(r.status, null);
      return r.ok;
    })
    .finally(() => (refreshing = null));
  return refreshing;
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  if (typeof window !== "undefined" && process.env.NEXT_PUBLIC_API_MOCKING === "enabled") {
    await (
      await import("@/mocks/browser")
    ).ready;
  }
  const send = () =>
    fetch(`/api/v1${path}`, {
      ...init,
      credentials: "include",
      headers: { "Content-Type": "application/json", Accept: "application/json", ...init?.headers },
    });
  let res: Response;
  try {
    res = await send();
  } catch (e) {
    // Only a read is sent again. A payment may have arrived although its answer was lost.
    if (init?.method && init.method !== "GET") throw e;
    // Retry once on transient network failure (e.g. backend cold start on first request).
    await new Promise((resolve) => setTimeout(resolve, 500));
    res = await send();
  }
  // T4.4: the access cookie lasts 15 minutes; renew it once, then give up.
  if (res.status === 401 && !NO_REFRESH.test(path)) {
    if (await refreshSession()) res = await send();
    if (res.status === 401 && typeof window !== "undefined" && isProtectedPath(location.pathname)) {
      location.assign(loginUrl(location.pathname, location.search));
    }
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, body);
  // Lets the admin sidebar refresh its counts after a saved change.
  if (
    init?.method &&
    /^\/(registrations|enrollments|payments|students|users|courses|trainers|events|inquiries|reports|dashboard|uploads)\b/.test(
      path,
    ) &&
    typeof window !== "undefined"
  ) {
    window.dispatchEvent(new Event("admin:changed"));
  }
  return body as T;
}

export function submitInquiry(input: InquiryInput & { locale: string }) {
  return apiFetch<{ id: string }>("/inquiries", { method: "POST", body: JSON.stringify(input) });
}

// Public content for the public site and Home sections (T2.4b draft). No auth.
export type PublicEvent = Pick<
  AdminEvent,
  | "slug"
  | "title"
  | "category"
  | "type"
  | "startsAt"
  | "endsAt"
  | "venue"
  | "summary"
  | "description"
>;
export type PublicTrainer = Pick<
  AdminTrainer,
  "id" | "firstName" | "lastName" | "category" | "headline" | "role" | "expertise" | "photoUrl"
>;
export type FeaturedCourse = { code: string; title: string };
// A wrong or wrapped payload must fail as an API error, so callers show their error state
// instead of crashing on a missing list (for example while the backend route is still a draft).
function listField<T>(body: unknown, key: string): T[] {
  const value =
    body !== null && typeof body === "object" ? (body as Record<string, unknown>)[key] : undefined;
  if (!Array.isArray(value)) throw new ApiError(502, body);
  return value as T[];
}

export const getPublicEvents = () =>
  apiFetch<unknown>("/events").then((body) => ({ events: listField<PublicEvent>(body, "events") }));
export const getPublicTrainers = () =>
  apiFetch<unknown>("/trainers").then((body) => ({
    trainers: listField<PublicTrainer>(body, "trainers"),
  }));
export const getFeaturedCourses = () =>
  apiFetch<unknown>("/courses").then((body) => ({
    courses: listField<FeaturedCourse>(body, "courses"),
  }));
/** One page of the public catalog. An online course comes with everything its card shows. */
export type CatalogPage = {
  courses: (CourseUpdate & { mode?: string })[];
  total: number;
  page: number;
  totalPages: number;
  /** An API without the online courses may leave it out. */
  categoryCounts?: Partial<Record<CourseCategory, number>>;
};
/** `path` is `/courses` with the catalog filters. */
export const getCatalogPage = (path: string) =>
  apiFetch<CatalogPage>(path).then((body) => ({
    ...body,
    courses: listField<CatalogPage["courses"][number]>(body, "courses"),
  }));
/** `path` is `/courses` with catalog filters, or `/courses/:code`. */
export const getCourseUpdates = (path: string) =>
  apiFetch<{ courses: CourseUpdate[]; totalPages: number } | { course: CourseUpdate }>(path).then(
    (r) =>
      "course" in r
        ? { courses: [r.course], totalPages: 1 }
        : { courses: r.courses, totalPages: r.totalPages },
  );

// Auth (T4.3). Proposed in docs/progress.md until T4.1 adds them to the contract.
// Tokens arrive as httpOnly cookies; nothing here reads or stores them.
const post = <T = unknown>(path: string, body: unknown) =>
  apiFetch<T>(path, { method: "POST", body: JSON.stringify(body) });

export const login = (input: LoginInput) =>
  post<{ user: SessionUser }>("/auth/login", { email: input.email, password: input.password });
export const registerAccount = (input: RegisterRequest & { locale: string }) =>
  post("/auth/register", input);
export const verifyEmail = (token: string) => post("/auth/verify-email", { token });
export const resendVerification = (email: string, locale: string) =>
  post("/auth/resend-verification", { email, locale });
export const forgotPassword = (email: string, locale: string) =>
  post("/auth/forgot-password", { email, locale });
export const resetPassword = (token: string, password: string) =>
  post("/auth/reset-password", { token, password });
export const changePassword = (input: ChangePasswordInput) => post("/auth/change-password", input);

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** Students only; null without a picture. */
  photoUrl?: string | null;
};
export const getMe = () => apiFetch<{ user: SessionUser }>("/auth/me");
export const logout = () => post("/auth/logout", {});

// Enrollment and student profile (T4.6). Proposed in docs/progress.md until T4.1/T4.7.
export type StudentProfile = {
  studentId: string;
  name: string;
  email: string;
  phone: string;
  organization: string;
  position: string;
};
export const getProfile = () => apiFetch<{ profile: StudentProfile }>("/auth/me");
export const updateProfile = (input: ProfileInput) =>
  apiFetch<{ profile: StudentProfile }>("/auth/me", {
    method: "PATCH",
    body: JSON.stringify(input),
  });

export type EnrollmentResult = {
  reference: string;
  studentId: string;
  // Phase 2: set for a paid course; the Phase 1 API leaves them out.
  holdUntil?: string | null;
  payToken?: string | null;
  quote?: Quote | null;
  /** The free seat of a Buy 1 Get 1, when that was the discount that applied. */
  freeReference?: string | null;
  status?: EnrollmentStatus;
  paymentStatus?: EnrollmentPaymentStatus;
};
export const enroll = (input: EnrollmentInput & { locale: string; freeCourseCode?: string }) =>
  post<EnrollmentResult>("/enrollments", input);

// Admin registrations (T5.6). Admins and Coordinators; filters go to the API as query params.
export type AdminRegistration = {
  reference: string;
  status: EnrollmentStatus;
  enrolledAt: string;
  updatedAt: string;
  courseCode: string;
  courseTitle: string;
  category: StudentEnrollment["category"];
  startsAt: string;
  studentId: string;
  name: string;
  email: string;
  phone: string;
  organization: string;
  position: string;
};
export const getAdminRegistrations = (filters: Record<string, string>) => {
  const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();
  return apiFetch<{ registrations: AdminRegistration[] }>(
    `/enrollments${query ? `?${query}` : ""}`,
  );
};
export const getAdminRegistration = (reference: string) =>
  apiFetch<{ registration: AdminRegistration }>(`/enrollments/${encodeURIComponent(reference)}`);
export const setAdminRegistrationStatus = (
  reference: string,
  status: Exclude<EnrollmentStatus, "pending">,
) =>
  apiFetch<{ registration: AdminRegistration }>(`/enrollments/${encodeURIComponent(reference)}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });

// Admin students (T5.7). Admins and Coordinators; search and CSV run in the browser.
export type AdminStudent = Pick<
  AdminRegistration,
  "studentId" | "name" | "email" | "phone" | "organization" | "position"
> & { createdAt: string; lastEnrolledAt: string; enrollmentCount: number };
export type AdminStudentEnrollment = Pick<
  AdminRegistration,
  "reference" | "status" | "enrolledAt" | "courseCode" | "courseTitle" | "category" | "startsAt"
> & {
  /** Phase 2 (P2.5-03): null until the first session of the batch has ended. */
  attendanceRate?: number | null;
};
export const getAdminStudents = () => apiFetch<{ students: AdminStudent[] }>("/students");
export const getAdminStudent = (studentId: string) =>
  apiFetch<{ student: AdminStudent; enrollments: AdminStudentEnrollment[] }>(
    `/students/${encodeURIComponent(studentId)}`,
  );

// Student account (T4.8) and linking past guest enrollments (T4.9).
export type EnrollmentStatus = "confirmed" | "pending" | "cancelled";
export type StudentEnrollment = {
  reference: string;
  courseCode: string;
  courseTitle: string;
  category: "AI" | "LAW" | "TAX" | "HR" | "IT" | "BUS";
  mode: "in_person" | "hybrid" | "online_live";
  startsAt: string;
  endsAt: string;
  venue: string;
  fee: number;
  status: EnrollmentStatus;
  enrolledAt: string;
  // Phase 2: `payToken` is set while the enrollment can still be paid.
  payToken?: string | null;
  totalCents?: number | null;
  // Phase 2 batches: absent in Phase 1; the link and sessions are empty unless confirmed.
  batchStatus?: BatchStatus;
  meetingUrl?: string | null;
  sessions?: {
    startsAt: string;
    endsAt: string;
    topic: string;
    location: string | null;
    meetingUrl: string | null;
  }[];
};
export const getMyEnrollments = () =>
  apiFetch<{ enrollments: StudentEnrollment[] }>("/me/enrollments");

// Admin staff accounts (T5.2). Administrator only; the roles they may manage are in lib/auth/permissions.
export type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  createdAt: string;
};
export const getStaffUsers = () => apiFetch<{ users: AdminUser[] }>("/users");
export const createStaffUser = (input: CreateStaffInput) =>
  post<{ user: AdminUser }>("/users", input);
export const deleteStaffUser = (id: string) =>
  apiFetch<null>(`/users/${encodeURIComponent(id)}`, { method: "DELETE" });

// Admin courses and webinars (T5.3/T5.4 draft). Staff can read and edit drafts; Admin-only
// actions publish, archive and soft delete (D4).
export type AdminCourseStatus = "draft" | "published" | "archived";
export type AdminCourseMode = "in_person" | "hybrid" | "online_live";
export type AdminCourse = CourseContent & {
  id: string;
  code: string;
  title: string;
  category: CourseCategory;
  level: CourseLevel;
  /** Preliminary part 1 to 3; null for the other levels. */
  part: number | null;
  mode: AdminCourseMode;
  durationKind: "short" | "long";
  durationLabel: string;
  startsAt: string;
  endsAt: string;
  deadline: string;
  capacity: number;
  trainerId: string | null;
  venue: string;
  fee: number;
  language: "km" | "en" | "km_en";
  audience: ("sme" | "startup" | "owner")[];
  certificate: boolean;
  summary: string;
  status: AdminCourseStatus;
  createdAt: string;
  updatedAt: string;
};
export type AdminCourseInput = CourseRequestInput;
export const getAdminCourses = () => apiFetch<{ courses: AdminCourse[] }>("/courses");
export const getAdminCourse = (id: string) =>
  apiFetch<{ course: AdminCourse }>(`/courses/${encodeURIComponent(id)}`);
export const previewAdminCourseCode = (input: {
  category: CourseCategory;
  level: CourseLevel;
  part: number | null;
  year: number;
}) => {
  const params = new URLSearchParams({
    category: input.category,
    level: input.level,
    year: String(input.year),
  });
  if (input.part !== null) params.set("part", String(input.part));
  return apiFetch<{ code: string }>(`/courses/code-preview?${params.toString()}`);
};
export const createAdminCourse = (input: AdminCourseInput) =>
  post<{ course: AdminCourse }>("/courses", input);
export const updateAdminCourse = (id: string, input: AdminCourseInput) =>
  apiFetch<{ course: AdminCourse }>(`/courses/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
export const publishAdminCourse = (id: string) =>
  post<{ course: AdminCourse }>(`/courses/${encodeURIComponent(id)}/publish`, {});
export const archiveAdminCourse = (id: string) =>
  post<{ course: AdminCourse }>(`/courses/${encodeURIComponent(id)}/archive`, {});
export const deleteAdminCourse = (id: string) =>
  apiFetch<null>(`/courses/${encodeURIComponent(id)}`, { method: "DELETE" });

// Admin trainers (T5.5 draft). Admins and Coordinators manage trainer profiles; the API
// generates the TRN- ID on create. Photos upload straight to storage with a presigned URL.
export type AdminTrainer = TrainerRequestInput & {
  id: string;
  trainerCode: string;
  createdAt: string;
  updatedAt: string;
  status: string;
};
export const trainerName = ({
  firstName,
  lastName,
}: Pick<AdminTrainer, "firstName" | "lastName">) => `${firstName} ${lastName}`.trim();
export const getAdminTrainers = () => apiFetch<{ trainers: AdminTrainer[] }>("/trainers");
export const getAdminTrainer = (id: string) =>
  apiFetch<{ trainer: AdminTrainer }>(`/trainers/${encodeURIComponent(id)}`);
export const createAdminTrainer = (input: TrainerRequestInput) =>
  post<{ trainer: AdminTrainer }>("/trainers", input);
export const updateAdminTrainer = (id: string, input: TrainerRequestInput) =>
  apiFetch<{ trainer: AdminTrainer }>(`/trainers/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
export const deleteAdminTrainer = (id: string) =>
  apiFetch<null>(`/trainers/${encodeURIComponent(id)}`, { method: "DELETE" });

// Admin events (T5.8a draft). Admins and Coordinators; the API makes the slug on create and
// keeps it after edits, so shared links keep working.
export type AdminEvent = EventRequestInput & {
  id: string;
  slug: string;
  createdAt: string;
  updatedAt: string;
};
export const getAdminEvents = () => apiFetch<{ events: AdminEvent[] }>("/events");
export const getAdminEvent = (id: string) =>
  apiFetch<{ event: AdminEvent }>(`/events/${encodeURIComponent(id)}`);
export const createAdminEvent = (input: EventRequestInput) =>
  post<{ event: AdminEvent }>("/events", input);
export const updateAdminEvent = (id: string, input: EventRequestInput) =>
  apiFetch<{ event: AdminEvent }>(`/events/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
export const deleteAdminEvent = (id: string) =>
  apiFetch<null>(`/events/${encodeURIComponent(id)}`, { method: "DELETE" });

// Admin inquiries (T5.8b draft). Admins and Coordinators read and close/reopen contact messages.
export type AdminInquiry = {
  id: string;
  name: string;
  email: string;
  phone: string;
  topic: InquiryTopic;
  message: string;
  locale: "en" | "km";
  status: InquiryStatus;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
};
export const getAdminInquiries = (filters: Record<string, string>) => {
  const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();
  return apiFetch<{ inquiries: AdminInquiry[] }>(`/inquiries${query ? `?${query}` : ""}`);
};
export const getAdminInquiry = (id: string) =>
  apiFetch<{ inquiry: AdminInquiry }>(`/inquiries/${encodeURIComponent(id)}`);
export const setAdminInquiryStatus = (id: string, status: InquiryStatus) =>
  apiFetch<{ inquiry: AdminInquiry }>(`/inquiries/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });

// Admin reports (T5.10 draft). Admins and Coordinators.
export type {
  AdminReport,
  AdminReportCategoryRow,
  AdminReportCourseRow,
  AdminReportPeriodRow,
  AdminReportSummary,
} from "@/features/admin/reports/compute";
export const getAdminReports = (filters: Record<string, string>) => {
  const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();
  return apiFetch<AdminReport>(`/reports${query ? `?${query}` : ""}`);
};

// Admin dashboard (T5.11 draft). Admins and Coordinators.
export type {
  AdminDashboard,
  AdminDashboardClosingOffering,
  AdminDashboardCounts,
  AdminDashboardRegistration,
} from "@/features/admin/dashboard/compute";
export const getAdminDashboard = () => apiFetch<AdminDashboard>("/dashboard");

/** Asks for a presigned upload URL, then PUTs the file there; returns the photo's URL. */
async function uploadPhoto(path: string, file: File) {
  const { uploadUrl, photoUrl } = await post<{ uploadUrl: string; photoUrl: string }>(path, {
    contentType: file.type,
    size: file.size,
  });
  const res = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  // Not its own status: a 401 from the storage does not mean the session ended.
  if (!res.ok) throw new ApiError(0, null);
  return photoUrl;
}
export const uploadTrainerPhoto = (file: File) => uploadPhoto("/uploads/trainer-photo", file);
export const uploadProfilePhoto = (file: File) => uploadPhoto("/uploads/profile-photo", file);
/** Null removes the picture. */
export const saveProfilePhoto = (photoUrl: string | null) =>
  apiFetch<{ photoUrl: string | null }>("/me/photo", {
    method: "PUT",
    body: JSON.stringify({ photoUrl }),
  });

export type LinkRequestResult = { sentTo: string; expiresInSeconds: number };
export const requestEnrollmentLink = () =>
  post<LinkRequestResult>("/me/link-enrollments/request", {});
export type LinkConfirmResult = { linked: number };
export const confirmEnrollmentLink = (code: string) =>
  post<LinkConfirmResult>("/me/link-enrollments/confirm", { code });

// ---------------------------------------------------------------------------
// Roles and permissions (T4.4). Fetched from the backend API instead of static
// data, so permission and role changes in the database take effect without a
// redeploy. The backend wraps successful responses in { success, data, ... };
// these helpers unwrap the `data` field.
// ---------------------------------------------------------------------------

export type BackendRole = {
  id: string;
  name: string;
  code: string;
  description: string | null;
  isSystem: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type BackendPermission = {
  id: string;
  name: string;
  code: string;
  module: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
};

async function apiData<T>(path: string): Promise<T> {
  const body = await apiFetch<{ data: T }>(path);
  return body.data;
}

/** All roles in the system, used to build the staff role list and role pickers. */
export const getRoles = () => apiData<BackendRole[]>("/roles");

/** All atomic permissions, used to build the permission → role grant map. */
export const getPermissions = () => apiData<BackendPermission[]>("/permissions");

/** The permissions granted to a single role, keyed by role id. */
export const getRolePermissions = (roleId: string) =>
  apiData<{ role: BackendRole; permissions: BackendPermission[] }>(
    `/permissions/roles/${encodeURIComponent(roleId)}`,
  );
