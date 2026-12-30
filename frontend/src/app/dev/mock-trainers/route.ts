import { NextResponse } from "next/server";

import { seedAdminTrainers, type StoredAdminTrainer } from "@/mocks/admin-trainers";
import { dropStoreIfSeedChanged } from "@/mocks/store-seed";

// T5.5 mock trainer store shared by every tab on this dev server. The MSW handlers own the
// rules; this route only reads and replaces the list. Dev + mock mode only.
const enabled =
  process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_API_MOCKING === "enabled";

const globalStore = globalThis as typeof globalThis & { __aaMockTrainers?: StoredAdminTrainer[] };
function store() {
  dropStoreIfSeedChanged("__aaMockTrainers", seedAdminTrainers);
  return (globalStore.__aaMockTrainers ??= seedAdminTrainers.map((t) => ({
    ...t,
    credentials: [...t.credentials],
  })));
}

const notFound = () => new Response("Not found", { status: 404 });

export async function GET() {
  if (!enabled) return notFound();
  return NextResponse.json({ trainers: store() });
}

export async function PUT(request: Request) {
  if (!enabled) return notFound();
  const body = (await request.json().catch(() => null)) as {
    trainers?: StoredAdminTrainer[];
  } | null;
  if (!Array.isArray(body?.trainers)) {
    return NextResponse.json({ code: "invalid_body" }, { status: 400 });
  }
  globalStore.__aaMockTrainers = body.trainers;
  return NextResponse.json(null);
}
