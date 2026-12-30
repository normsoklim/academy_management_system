import { getResponse } from "msw";
import { vi } from "vitest";

import type { AdminRegistration } from "@/lib/api/client";
import type { StaffRole } from "@/lib/auth/permissions";

import { seedAdminCourses } from "../admin-courses";
import { seedAdminRegistrations } from "../admin-registrations";
import { seedAdminTrainers } from "../admin-trainers";
import { COURSE_STORE } from "../courses-store";
import { REGISTRATION_STORE } from "../registrations-store";
import { TRAINER_STORE } from "../trainers-store";
import { phase2Handlers } from "./index";

// Test helper: runs the Phase 2 mocks against an in-memory copy of the dev stores.
// Call in beforeEach, and `vi.unstubAllGlobals()` in afterEach.
export function stubStores() {
  const saved = new Map<string, unknown>();
  let registrations = structuredClone(seedAdminRegistrations);
  let courses = structuredClone(seedAdminCourses);
  let trainers = structuredClone(seedAdminTrainers);
  const users = (["trainer", "coordinator", "finance", "admin"] as const).map((role) => ({
    id: `usr-${role}`,
    // The trainer account is linked to a trainer profile by name in the mocks.
    name: role === "trainer" ? "Dr. KEO Dara" : role,
    email: `${role}@example.com`,
    role,
  }));
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (url.startsWith("/dev/mock-staff")) return Response.json({ users, deletedEmails: [] });
    if (url === REGISTRATION_STORE) {
      if (init?.method !== "PUT") return Response.json({ registrations });
      registrations = (JSON.parse(String(init.body)) as { registrations: AdminRegistration[] })
        .registrations;
      return Response.json(null);
    }
    if (url === COURSE_STORE) {
      if (init?.method !== "PUT") return Response.json({ courses });
      courses = (JSON.parse(String(init.body)) as { courses: typeof courses }).courses;
      return Response.json(null);
    }
    if (url === TRAINER_STORE) {
      if (init?.method !== "PUT") return Response.json({ trainers });
      trainers = (JSON.parse(String(init.body)) as { trainers: typeof trainers }).trainers;
      return Response.json(null);
    }
    if (!url.startsWith("/dev/mock-phase2")) throw new Error(`unexpected fetch ${url}`);
    if (init?.method !== "PUT") return Response.json({ value: saved.get(url) ?? null });
    saved.set(url, (JSON.parse(String(init.body)) as { value: unknown }).value);
    return Response.json(null);
  });
}

/** `as` null is signed out; "student" is any student. The body is typed by the caller. */
export async function callApi<T = Record<string, unknown>>(
  as: StaffRole | "student" | null,
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
) {
  const cookie = as ? `aa_access=1; aa_refresh=${encodeURIComponent(`${as}@example.com`)}` : "";
  const isForm = body instanceof FormData;
  const response = await getResponse(
    phase2Handlers,
    new Request(`http://localhost/api/v1${path}`, {
      method,
      headers: { ...(isForm ? {} : { "Content-Type": "application/json" }), cookie, ...headers },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    }),
    { baseUrl: "http://localhost" },
  );
  if (!response) throw new Error(`no mock for ${method} ${path}`);
  return { status: response.status, body: (await response.json().catch(() => null)) as T };
}
