import { describe, expect, it } from "vitest";

import {
  credentialLines,
  nextTrainerId,
  photoProblem,
  trainerFormSchema,
  trainerRequestSchema,
} from "./schema";

const validForm = {
  firstName: "Ms. LIM",
  lastName: "Sopheap",
  category: "HR",
  headline: "People lead at Example Co., Ltd",
  role: "Expert Trainer (HR)",
  expertise: "Hiring, onboarding and team habits.",
  bio: "Sopheap trains managers on fair, simple people practices.",
  credentials: "MBA, Example University\n\n  10+ years in HR  ",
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
} as const;

describe("trainer schemas", () => {
  it("accepts a complete form and splits credentials into trimmed lines", () => {
    expect(trainerFormSchema.safeParse(validForm).success).toBe(true);
    expect(credentialLines(validForm.credentials)).toEqual([
      "MBA, Example University",
      "10+ years in HR",
    ]);
  });

  it("reports missing fields with translation keys", () => {
    const result = trainerFormSchema.safeParse({ ...validForm, firstName: " ", bio: "" });
    const messages = result.success ? [] : result.error.issues.map((i) => i.message);
    expect(messages).toEqual(expect.arrayContaining(["firstNameRequired", "bioRequired"]));
  });

  it("limits credentials to 10 lines", () => {
    const credentials = Array.from({ length: 11 }, (_, i) => `Line ${i}`).join("\n");
    const result = trainerFormSchema.safeParse({ ...validForm, credentials });
    expect(result.success ? null : result.error.issues[0].message).toBe("credentialsTooMany");
  });

  it("only accepts https or root-relative photo URLs", () => {
    const request = { ...validForm, credentials: [] };
    expect(
      trainerRequestSchema.safeParse({ ...request, photoUrl: "/dev/mock-uploads/a" }).success,
    ).toBe(true);
    expect(
      trainerRequestSchema.safeParse({ ...request, photoUrl: "javascript:alert(1)" }).success,
    ).toBe(false);
  });
});

describe("photoProblem", () => {
  it("accepts small JPEG, PNG and WebP files", () => {
    expect(photoProblem({ type: "image/png", size: 1000 })).toBeNull();
  });
  it("rejects other types and files over 2 MB", () => {
    expect(photoProblem({ type: "image/gif", size: 1000 })).toBe("photoType");
    expect(photoProblem({ type: "image/jpeg", size: 2 * 1024 * 1024 + 1 })).toBe("photoTooLarge");
  });
});

describe("nextTrainerId", () => {
  it("counts up within the year, keeping deleted IDs reserved", () => {
    const ids = ["TRN-2026-00001", "TRN-2026-00004", "TRN-2025-00009"];
    expect(nextTrainerId(ids, 2026)).toBe("TRN-2026-00005");
    expect(nextTrainerId(ids, 2027)).toBe("TRN-2027-00001");
  });
});
