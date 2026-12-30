import { NextResponse } from "next/server";

import { STAFF_ROLES, type StaffRole } from "@/lib/auth/permissions";
import { publicStaffUser, seedStaffAccounts, type MockStaffAccount } from "@/mocks/staff";
import { dropStoreIfSeedChanged } from "@/mocks/store-seed";

// T5.2 mock store shared by every tab and browser profile on this dev server (localStorage
// is not shared with private windows). Dev + mock mode only; hidden in production builds.
const enabled =
  process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_API_MOCKING === "enabled";

type Store = { accounts: MockStaffAccount[]; deletedEmails: string[]; nextNumber: number };
const globalStore = globalThis as typeof globalThis & { __aaMockStaff?: Store };

function store(): Store {
  dropStoreIfSeedChanged("__aaMockStaff", seedStaffAccounts);
  globalStore.__aaMockStaff ??= {
    accounts: seedStaffAccounts.map((account) => ({ ...account })),
    deletedEmails: [],
    // Highest seeded id + 1: flags can leave gaps, so the count would collide.
    nextNumber: Math.max(...seedStaffAccounts.map((account) => Number(account.id.slice(-5)))) + 1,
  };
  return globalStore.__aaMockStaff;
}

const notFound = () => new Response("Not found", { status: 404 });

export async function GET() {
  if (!enabled) return notFound();
  const current = store();
  return NextResponse.json({ users: current.accounts, deletedEmails: current.deletedEmails });
}

export async function POST(request: Request) {
  if (!enabled) return notFound();
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    role?: StaffRole;
    name?: string;
    password?: string;
  } | null;
  if (!body?.email || !body.role) {
    return NextResponse.json({ code: "invalid_body" }, { status: 400 });
  }

  const email = body.email.trim().toLowerCase();
  if (!STAFF_ROLES.includes(body.role)) {
    return NextResponse.json({ code: "invalid_body" }, { status: 400 });
  }
  const current = store();
  if (
    current.accounts.some((account) => account.email === email) ||
    email === "student@example.com"
  ) {
    return NextResponse.json({ code: "email_taken" }, { status: 409 });
  }

  const account: MockStaffAccount = {
    id: `usr-2026-${String(current.nextNumber++).padStart(5, "0")}`,
    // Empty until the staff member accepts; a trainer invitation (P2.1-08) sends both.
    name: body.name ?? "",
    email,
    role: body.role,
    createdAt: new Date().toISOString(),
    password: body.password ?? "password123",
  };
  current.accounts.unshift(account);
  current.deletedEmails = current.deletedEmails.filter((deleted) => deleted !== email);
  return NextResponse.json({ user: publicStaffUser(account) }, { status: 201 });
}

export async function PATCH(request: Request) {
  if (!enabled) return notFound();
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    password?: string;
  } | null;
  if (!body?.email || !body.password) {
    return NextResponse.json({ code: "invalid_body" }, { status: 400 });
  }
  const email = body.email.trim().toLowerCase();
  const current = store();
  const account = current.accounts.find((item) => item.email === email);
  if (!account) return NextResponse.json({ code: "user_not_found" }, { status: 404 });
  account.password = body.password;
  return NextResponse.json({ user: publicStaffUser(account) });
}

export async function DELETE(request: Request) {
  if (!enabled) return notFound();
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ code: "invalid_body" }, { status: 400 });
  const current = store();
  const account = current.accounts.find((item) => item.id === id);
  if (!account) return NextResponse.json({ code: "user_not_found" }, { status: 404 });
  current.accounts = current.accounts.filter((item) => item.id !== id);
  if (!current.deletedEmails.includes(account.email)) current.deletedEmails.push(account.email);
  return NextResponse.json(null);
}
