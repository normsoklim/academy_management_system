import { NextResponse } from "next/server";

// Phase 2 mock stores shared by every tab on this dev server, one JSON value per name. The MSW
// handlers in src/mocks/phase2 own the rules and the seeds. Dev + mock mode only.
const enabled =
  process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_API_MOCKING === "enabled";

const globalStore = globalThis as typeof globalThis & { __aaMockPhase2?: Map<string, unknown> };
const store = () => (globalStore.__aaMockPhase2 ??= new Map());

const notFound = () => new Response("Not found", { status: 404 });
const nameOf = (request: Request) => new URL(request.url).searchParams.get("name") ?? "";

export async function GET(request: Request) {
  if (!enabled) return notFound();
  return NextResponse.json({ value: store().get(nameOf(request)) ?? null });
}

export async function PUT(request: Request) {
  if (!enabled) return notFound();
  const body = (await request.json().catch(() => null)) as { value?: unknown } | null;
  if (!nameOf(request) || body?.value === undefined) {
    return NextResponse.json({ code: "invalid_body" }, { status: 400 });
  }
  store().set(nameOf(request), body.value);
  return NextResponse.json(null);
}
