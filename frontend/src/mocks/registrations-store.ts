import type { AdminRegistration } from "@/lib/api/client";

import { changeStore, readStore } from "./shared-read";

// Registrations shared by handlers.ts and the Phase 2 checkout (route: app/dev/mock-registrations).
export const REGISTRATION_STORE = "/dev/mock-registrations";

export async function readRegistrations(): Promise<AdminRegistration[]> {
  const saved = await readStore<{ registrations: AdminRegistration[] }>(REGISTRATION_STORE);
  if (!saved) throw new Error("mock registration store unavailable");
  return saved.registrations;
}

export async function writeRegistrations(registrations: AdminRegistration[]) {
  const response = await changeStore(REGISTRATION_STORE, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ registrations }),
  });
  if (!response.ok) throw new Error("mock registration store unavailable");
}
