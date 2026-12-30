import { NextResponse } from "next/server";

import { seedAdminEvents, type StoredAdminEvent } from "@/mocks/admin-events";
import { dropStoreIfSeedChanged } from "@/mocks/store-seed";

// T5.8a mock event store shared by every tab on this dev server. The MSW handlers own the
// rules; this route only reads and replaces the list. Dev + mock mode only.
const enabled =
  process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_API_MOCKING === "enabled";

const globalStore = globalThis as typeof globalThis & { __aaMockEvents?: StoredAdminEvent[] };
function store() {
  dropStoreIfSeedChanged("__aaMockEvents", seedAdminEvents);
  return (globalStore.__aaMockEvents ??= seedAdminEvents.map((e) => ({
    ...e,
    description: [...e.description],
  })));
}

const notFound = () => new Response("Not found", { status: 404 });

export async function GET() {
  if (!enabled) return notFound();
  return NextResponse.json({ events: store() });
}

export async function PUT(request: Request) {
  if (!enabled) return notFound();
  const body = (await request.json().catch(() => null)) as { events?: StoredAdminEvent[] } | null;
  if (!Array.isArray(body?.events)) {
    return NextResponse.json({ code: "invalid_body" }, { status: 400 });
  }
  globalStore.__aaMockEvents = body.events;
  return NextResponse.json(null);
}
