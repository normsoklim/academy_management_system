import { NextResponse } from "next/server";

import { seedAdminCourses, type StoredAdminCourse } from "@/mocks/admin-courses";
import { dropStoreIfSeedChanged } from "@/mocks/store-seed";

// T5.4 mock course store shared by every tab and browser profile on this dev server, so a
// Coordinator's draft can be published by an Admin in another window. The MSW handlers own the
// rules; this route only reads and replaces the list. Dev + mock mode only.
const enabled =
  process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_API_MOCKING === "enabled";

const globalStore = globalThis as typeof globalThis & { __aaMockCourses?: StoredAdminCourse[] };
function store() {
  dropStoreIfSeedChanged("__aaMockCourses", seedAdminCourses);
  return (globalStore.__aaMockCourses ??= seedAdminCourses.map((c) => ({ ...c })));
}

const notFound = () => new Response("Not found", { status: 404 });

export async function GET() {
  if (!enabled) return notFound();
  return NextResponse.json({ courses: store() });
}

export async function PUT(request: Request) {
  if (!enabled) return notFound();
  const body = (await request.json().catch(() => null)) as {
    courses?: StoredAdminCourse[];
  } | null;
  if (!Array.isArray(body?.courses)) {
    return NextResponse.json({ code: "invalid_body" }, { status: 400 });
  }
  globalStore.__aaMockCourses = body.courses;
  return NextResponse.json(null);
}
