import type { AdminRegistration } from "@/lib/api/client";

// Registrations shared by handlers.ts and the Phase 2 checkout (route: app/dev/mock-registrations).
export const REGISTRATION_STORE = "/dev/mock-registrations";

export async function readRegistrations(): Promise<AdminRegistration[]> {
  const response = await fetch(REGISTRATION_STORE, { cache: "no-store" });
  if (!response.ok) throw new Error("mock registration store unavailable");
  return ((await response.json()) as { registrations: AdminRegistration[] }).registrations;
}

export async function writeRegistrations(registrations: AdminRegistration[]) {
  const response = await fetch(REGISTRATION_STORE, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ registrations }),
  });
  if (!response.ok) throw new Error("mock registration store unavailable");
}
