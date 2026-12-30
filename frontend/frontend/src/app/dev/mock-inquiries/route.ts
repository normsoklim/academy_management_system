import { NextResponse } from "next/server";

import type { AdminInquiry } from "@/lib/api/client";
import { seedAdminInquiries } from "@/mocks/admin-inquiries";
import { dropStoreIfSeedChanged } from "@/mocks/store-seed";

// T5.8b mock inquiry store shared by every tab on this dev server. The MSW handlers own
// the rules; this route only reads and replaces the list. Dev + mock mode only.
const enabled =
  process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_API_MOCKING === "enabled";

const globalStore = globalThis as typeof globalThis & { __aaMockInquiries?: AdminInquiry[] };
function store() {
  dropStoreIfSeedChanged("__aaMockInquiries", seedAdminInquiries);
  return (globalStore.__aaMockInquiries ??= seedAdminInquiries.map((i) => ({ ...i })));
}

const notFound = () => new Response("Not found", { status: 404 });

export async function GET() {
  if (!enabled) return notFound();
  return NextResponse.json({ inquiries: store() });
}

export async function PUT(request: Request) {
  if (!enabled) return notFound();
  const body = (await request.json().catch(() => null)) as { inquiries?: AdminInquiry[] } | null;
  if (!Array.isArray(body?.inquiries)) {
    return NextResponse.json({ code: "invalid_body" }, { status: 400 });
  }
  globalStore.__aaMockInquiries = body.inquiries;
  return NextResponse.json(null);
}
