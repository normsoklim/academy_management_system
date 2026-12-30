import type { Course } from "@/features/catalog/data";
import { apiFetch, type AdminCourseStatus, type AdminRegistration } from "@/lib/api/client";
import { fetchAllPages, type BatchStatus, type CompletionRules } from "@/lib/api/phase2";

import type { Session } from "../trainer-portal/api";
import type { BatchInput, GenerateInput, SessionInput } from "./schema";

// Batches, sessions and rosters (P2.1 draft in docs/api-contract.md). A batch is the operational
// side of an admin course: same id, same code.
export type { Session };
export type BatchTrainer = { id: string; name: string };
export type AdminBatch = {
  id: string;
  code: string;
  courseTitle: string;
  category: Course["category"];
  mode: Course["mode"];
  status: BatchStatus;
  courseStatus: AdminCourseStatus;
  startsAt: string;
  endsAt: string;
  deadline: string;
  capacity: number;
  confirmedSeats: number;
  heldSeats: number;
  seatsLeft: number;
  venue: string;
  meetingUrl: string | null;
  /** The first one is the lead trainer. */
  trainers: BatchTrainer[];
  sessionCount: number;
  completionRules: CompletionRules;
  updatedAt: string;
};
export type OtherBatch = Pick<AdminBatch, "id" | "code" | "startsAt" | "status" | "seatsLeft">;
/** A warning only: the change is saved. */
export type TrainerOverlap = {
  trainerId: string;
  trainerName: string;
  sessionId: string;
  startsAt: string;
  otherBatchCode: string;
  otherStartsAt: string;
};
export type BatchPage = {
  batches: AdminBatch[];
  total: number;
  page: number;
  pageSize: number;
  statusCounts: Record<BatchStatus, number>;
};
export type BatchDetail = { batch: AdminBatch; sessions: Session[]; otherBatches: OtherBatch[] };
export type StatusInput = {
  status: "open" | "closed" | "completed" | "cancelled";
  reason?: string;
};

const path = (id: string) => `/batches/${encodeURIComponent(id)}`;
const session = (id: string, sessionId: string) =>
  `${path(id)}/sessions/${encodeURIComponent(sessionId)}`;
const send = (method: string, body: unknown) => ({ method, body: JSON.stringify(body) });

export const getAllBatches = () => fetchAllPages<AdminBatch>("/batches", "batches");
export const getBatch = (id: string) => apiFetch<BatchDetail>(path(id));
export const updateBatch = (id: string, input: BatchInput) =>
  apiFetch<{ batch: AdminBatch }>(path(id), send("PATCH", input));
export const setBatchStatus = (id: string, input: StatusInput) =>
  apiFetch<{ batch: AdminBatch }>(`${path(id)}/status`, send("POST", input));
export const setBatchTrainers = (id: string, trainerIds: string[]) =>
  apiFetch<{ batch: AdminBatch; warnings: TrainerOverlap[] }>(
    `${path(id)}/trainers`,
    send("PUT", { trainerIds }),
  );

export const generateSessions = (id: string, input: GenerateInput) =>
  apiFetch<{ sessions: Session[]; warnings: TrainerOverlap[] }>(
    `${path(id)}/sessions/generate`,
    send("POST", input),
  );
export const createSession = (id: string, input: SessionInput) =>
  apiFetch<{ session: Session; warnings: TrainerOverlap[] }>(
    `${path(id)}/sessions`,
    send("POST", input),
  );
export const updateSession = (id: string, sessionId: string, input: SessionInput) =>
  apiFetch<{ session: Session; warnings: TrainerOverlap[] }>(
    session(id, sessionId),
    send("PATCH", input),
  );
export const deleteSession = (id: string, sessionId: string) =>
  apiFetch<null>(session(id, sessionId), { method: "DELETE" });

export const moveRegistration = (reference: string, batchId: string) =>
  apiFetch<{ registration: AdminRegistration }>(
    `/enrollments/${encodeURIComponent(reference)}/move`,
    send("POST", { batchId }),
  );
