import type { StoredAdminTrainer } from "./admin-trainers";

import { changeStore, readStore } from "./shared-read";

// Trainer profiles shared by handlers.ts and the Phase 2 mocks (route: app/dev/mock-trainers).
export const TRAINER_STORE = "/dev/mock-trainers";

export async function readTrainers(): Promise<StoredAdminTrainer[]> {
  const saved = await readStore<{ trainers: StoredAdminTrainer[] }>(TRAINER_STORE);
  if (!saved) throw new Error("mock trainer store unavailable");
  return saved.trainers;
}

export async function writeTrainers(trainers: StoredAdminTrainer[]) {
  const response = await changeStore(TRAINER_STORE, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ trainers }),
  });
  if (!response.ok) throw new Error("mock trainer store unavailable");
}
