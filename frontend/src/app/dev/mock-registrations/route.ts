import { NextResponse } from "next/server";

import type { AdminRegistration } from "@/lib/api/client";
import { seedAdminRegistrations } from "@/mocks/admin-registrations";
import { seedPayments } from "@/mocks/phase2/payments-seed";
import { dropStoreIfSeedChanged } from "@/mocks/store-seed";

// T5.6 mock registration store shared by every tab on this dev server. The MSW handlers own
// the rules; this route only reads and replaces the list. Dev + mock mode only.
const enabled =
  process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_API_MOCKING === "enabled";

const globalStore = globalThis as typeof globalThis & {
  __aaMockRegistrations?: AdminRegistration[];
};
function store() {
  // The payments too: a saved seat whose payment was reset would look unpaid.
  dropStoreIfSeedChanged("__aaMockRegistrations", [seedAdminRegistrations, seedPayments]);
  return (globalStore.__aaMockRegistrations ??= seedAdminRegistrations.map((r) => ({ ...r })));
}

const notFound = () => new Response("Not found", { status: 404 });

export async function GET() {
  if (!enabled) return notFound();
  return NextResponse.json({ registrations: store() });
}

export async function PUT(request: Request) {
  if (!enabled) return notFound();
  const body = (await request.json().catch(() => null)) as {
    registrations?: AdminRegistration[];
  } | null;
  if (!Array.isArray(body?.registrations)) {
    return NextResponse.json({ code: "invalid_body" }, { status: 400 });
  }
  globalStore.__aaMockRegistrations = body.registrations;
  return NextResponse.json(null);
}
