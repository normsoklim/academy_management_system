import { isoToLocalInput, localInputToIso } from "../courses/schema";
import type { AdminBatch, Session } from "./api";
import { batchErrorKeys, type BatchInput, type GenerateInput, type SessionInput } from "./schema";

// The forms hold local Cambodia times and empty strings; the API takes ISO times and nulls.
export type BatchValues = Omit<BatchInput, "meetingUrl"> & { meetingUrl: string };
export type SessionValues = Record<keyof SessionInput, string>;
export type GenerateValues = Omit<GenerateInput, "weekdays" | "location" | "meetingUrl"> & {
  weekdays: string[] | false;
  location: string;
  meetingUrl: string;
};

const optional = (value: string) => value.trim() || null;

export const batchValues = (b: AdminBatch): BatchValues => ({
  startsAt: isoToLocalInput(b.startsAt),
  endsAt: isoToLocalInput(b.endsAt),
  deadline: isoToLocalInput(b.deadline),
  capacity: b.capacity,
  venue: b.venue,
  meetingUrl: b.meetingUrl ?? "",
});

export const toBatchInput = (v: BatchValues): BatchInput => ({
  ...v,
  startsAt: localInputToIso(v.startsAt),
  endsAt: localInputToIso(v.endsAt),
  deadline: localInputToIso(v.deadline),
  meetingUrl: optional(v.meetingUrl),
});

export const sessionValues = (s?: Session): SessionValues => ({
  startsAt: s ? isoToLocalInput(s.startsAt) : "",
  endsAt: s ? isoToLocalInput(s.endsAt) : "",
  topic: s?.topic ?? "",
  location: s?.location ?? "",
  meetingUrl: s?.meetingUrl ?? "",
});

export const toSessionInput = (v: SessionValues): SessionInput => ({
  startsAt: localInputToIso(v.startsAt),
  endsAt: localInputToIso(v.endsAt),
  topic: v.topic,
  location: optional(v.location),
  meetingUrl: optional(v.meetingUrl),
});

export const toGenerateInput = (v: GenerateValues): GenerateInput => ({
  ...v,
  weekdays: (v.weekdays || []).map(Number),
  location: optional(v.location),
  meetingUrl: optional(v.meetingUrl),
});

export const fieldErrorKey = (message: string) =>
  batchErrorKeys.find((key) => key === message) ?? "invalid";
