import { apiFetch } from "@/lib/api/client";
import type { AssessmentResult, BatchStatus, CompletionRules } from "@/lib/api/phase2";
import type { Course } from "@/features/catalog/data";

import type { AttendanceStatus, MarksInput, ResultsInput } from "./schema";

export type TrainerBatch = {
  id: string;
  code: string;
  courseTitle: string;
  category: Course["category"];
  mode: Course["mode"];
  status: BatchStatus;
  startsAt: string;
  endsAt: string;
  venue: string;
  meetingUrl: string | null;
  confirmedSeats: number;
  sessionCount: number;
  nextSession: { id: string; startsAt: string } | null;
  assessment: CompletionRules["assessment"];
};
/** What marking needs to know, so the staff batch page can use the same sections. */
export type MarkableBatch = Pick<TrainerBatch, "id" | "status" | "venue" | "meetingUrl">;
export type Session = {
  id: string;
  startsAt: string;
  endsAt: string;
  topic: string;
  location: string | null;
  meetingUrl: string | null;
  attendanceTaken: boolean;
};
export type RosterRow = { reference: string; name: string; organization: string };
export type TrainerBatchDetail = {
  batch: TrainerBatch;
  sessions: Session[];
  roster: RosterRow[];
};
export type Attendance = {
  session: Session;
  rows: (RosterRow & { status: AttendanceStatus | null })[];
};
/** One batch, every session and student (P2.5-03). The API works out the rates. */
export type BatchAttendance = {
  sessions: Session[];
  rows: (RosterRow & {
    studentId: string;
    marks: Record<string, AttendanceStatus | null>;
    attended: number;
    unmarked: number;
    attendanceRate: number | null;
  })[];
  attendanceRate: number | null;
};
export type Assessments = {
  completionRules: CompletionRules;
  rows: (RosterRow & { result: AssessmentResult | null })[];
};

const patch = (body: unknown) => ({ method: "PATCH", body: JSON.stringify(body) });
const admin = (id: string) => `/batches/${encodeURIComponent(id)}`;

export const getTrainerBatches = () => apiFetch<{ batches: TrainerBatch[] }>("/trainer/batches");
export const getTrainerBatch = (id: string) =>
  apiFetch<TrainerBatchDetail>(`/trainer/batches/${encodeURIComponent(id)}`);

const attendancePath = (id: string, sessionId: string) =>
  `${admin(id)}/sessions/${encodeURIComponent(sessionId)}/attendance`;
export const getAttendance = (id: string, sessionId: string) =>
  apiFetch<Attendance>(attendancePath(id, sessionId));
export const saveAttendance = (id: string, sessionId: string, input: MarksInput) =>
  apiFetch<Attendance>(attendancePath(id, sessionId), patch(input));

export const getBatchAttendance = (id: string) =>
  apiFetch<BatchAttendance>(`${admin(id)}/attendance`);

export const getAssessments = (id: string) => apiFetch<Assessments>(`${admin(id)}/assessments`);
export const saveAssessments = (id: string, input: ResultsInput) =>
  apiFetch<Assessments>(`${admin(id)}/assessments`, patch(input));
