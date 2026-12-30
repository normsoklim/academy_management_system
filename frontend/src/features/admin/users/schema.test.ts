import { describe, expect, it } from "vitest";

import { STAFF_ROLES } from "@/lib/auth/permissions";

import { createStaffSchema } from "./schema";

const valid = {
  email: "sokha.meas@example.com",
  role: "coordinator" as const,
};

const errorOf = (input: Partial<typeof valid>, field: keyof typeof valid) => {
  const result = createStaffSchema.safeParse({ ...valid, ...input });
  if (result.success) return undefined;
  return result.error.issues.find((i) => i.path[0] === field)?.message;
};

describe("createStaffSchema", () => {
  it("accepts and trims an email and role", () => {
    expect(createStaffSchema.parse({ ...valid, email: "  sokha.meas@example.com  " })).toEqual({
      email: "sokha.meas@example.com",
      role: "coordinator",
    });
  });

  it("does not ask for a name or password", () => {
    expect(createStaffSchema.parse(valid)).not.toHaveProperty("name");
    expect(createStaffSchema.parse(valid)).not.toHaveProperty("password");
  });

  it("rejects invalid emails", () => {
    expect(errorOf({ email: "not-an-email" }, "email")).toBe("emailInvalid");
    expect(errorOf({ email: "" }, "email")).toBe("emailInvalid");
  });

  it("accepts every staff role and rejects student", () => {
    for (const role of STAFF_ROLES) {
      expect(createStaffSchema.safeParse({ ...valid, role }).success).toBe(true);
    }
    expect(errorOf({ role: "student" as typeof valid.role }, "role")).toBe("roleInvalid");
  });
});
