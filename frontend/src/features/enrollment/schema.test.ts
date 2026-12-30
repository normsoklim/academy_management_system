import { describe, expect, it } from "vitest";

import { enrollmentSchema } from "./schema";

const valid = {
  courseCode: "AI2602-101",
  name: "SOK Malis",
  email: "malis@example.com",
  phone: "012-000-042",
  organization: "Example Co., Ltd",
  position: "Operations Manager",
};

const errorOf = (input: Partial<typeof valid>, field: keyof typeof valid) => {
  const result = enrollmentSchema.safeParse({ ...valid, ...input });
  if (result.success) return undefined;
  return result.error.issues.find((i) => i.path[0] === field)?.message;
};

describe("enrollmentSchema", () => {
  it("accepts a complete guest enrollment and trims text fields", () => {
    const parsed = enrollmentSchema.parse({
      ...valid,
      name: "  SOK Malis  ",
      email: " malis@example.com ",
      phone: " 012-000-042 ",
    });
    expect(parsed).toMatchObject({
      name: "SOK Malis",
      email: "malis@example.com",
      phone: "012-000-042",
    });
  });

  it("allows organization and position to be empty", () => {
    expect(enrollmentSchema.safeParse({ ...valid, organization: "", position: "" }).success).toBe(
      true,
    );
  });

  it("requires a course, name, email and phone", () => {
    expect(errorOf({ courseCode: "" }, "courseCode")).toBe("courseRequired");
    expect(errorOf({ name: "" }, "name")).toBe("nameRequired");
    expect(errorOf({ email: "" }, "email")).toBe("emailInvalid");
    expect(errorOf({ phone: "" }, "phone")).toBe("phoneRequired");
  });

  it("rejects bad emails, phones and over-long fields", () => {
    expect(errorOf({ email: "not-an-email" }, "email")).toBe("emailInvalid");
    expect(errorOf({ phone: "12" }, "phone")).toBe("phoneInvalid");
    expect(errorOf({ name: "x".repeat(101) }, "name")).toBe("nameTooLong");
    expect(errorOf({ organization: "x".repeat(121) }, "organization")).toBe("organizationTooLong");
    expect(errorOf({ position: "x".repeat(121) }, "position")).toBe("positionTooLong");
  });
});
