import { trainers } from "@/features/trainers/data";
import type { AdminTrainer } from "@/lib/api/client";

/** Soft-deleted trainers stay in the mock store so their TRN- IDs remain reserved. */
export type StoredAdminTrainer = AdminTrainer & { deleted?: boolean };

// T5.5 mock admin trainers, seeded from the fake public trainer fixtures (no photos yet).
export const seedAdminTrainers: StoredAdminTrainer[] = trainers.map((trainer) => ({
  id: trainer.id,
  name: trainer.name,
  category: trainer.category,
  headline: trainer.headline,
  role: trainer.role,
  expertise: trainer.expertise,
  bio: trainer.bio,
  credentials: [...trainer.credentials],
  photoUrl: null,
  createdAt: "2026-09-01T09:00:00+07:00",
  updatedAt: "2026-09-01T09:00:00+07:00",
}));
