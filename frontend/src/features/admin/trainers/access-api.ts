import { apiFetch } from "@/lib/api/client";

import type { InviteInput } from "./access-schema";

// Trainer logins (P2.1-08), as in docs/api-contract.md. Admin only.
export type TrainerAccount = {
  trainerId: string;
  name: string;
  status: "none" | "invited" | "active";
  email: string | null;
  invitedAt: string | null;
  expiresAt: string | null;
};

export const getTrainerAccounts = () =>
  apiFetch<{ accounts: TrainerAccount[] }>("/trainer-accounts");

export const inviteTrainer = (id: string, input: InviteInput) =>
  apiFetch<null>(`/trainers/${encodeURIComponent(id)}/invitation`, {
    method: "POST",
    body: JSON.stringify(input),
  });
