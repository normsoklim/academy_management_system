import { trainers } from "@/features/trainers/data";
import type { AdminTrainer } from "@/lib/api/client";

/** Soft-deleted trainers stay in the mock store so their TRN- IDs remain reserved. */
export type StoredAdminTrainer = AdminTrainer & { name: string; deleted?: boolean };

// T5.5 mock admin trainers, seeded from the fake public trainer fixtures (no photos yet).
export const seedAdminTrainers: StoredAdminTrainer[] = trainers.map((trainer) => ({
  id: trainer.id,
  trainerCode: trainer.id,
  name: trainer.name,
  // The sample has one name with a title; both parts together show it unchanged.
  firstName: trainer.name.slice(0, trainer.name.lastIndexOf(" ")),
  lastName: trainer.name.slice(trainer.name.lastIndexOf(" ") + 1),
  category: trainer.category,
  headline: trainer.headline,
  role: trainer.role,
  expertise: trainer.expertise,
  bio: trainer.bio,
  credentials: [...trainer.credentials],
  photoUrl: null,
  gender: null,
  dateOfBirth: null,
  email: null,
  phone: null,
  address: null,
  qualification: null,
  specialization: null,
  experienceYears: null,
  employmentType: null,
  hireDate: null,
  notes: null,
  status: "ACTIVE",
  createdAt: "2026-09-01T09:00:00+07:00",
  updatedAt: "2026-09-01T09:00:00+07:00",
}));
