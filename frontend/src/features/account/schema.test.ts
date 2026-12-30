import { describe, expect, it } from "vitest";

import { otpSchema, profileInputSchema } from "./schema";

const valid = {
  name: "SOK Malis",
  phone: "012-000-042",
  organization: "Example Co., Ltd",
  position: "Operations Manager",
};

const errorOf = (
  input: Partial<typeof valid>,
  field: keyof typeof valid,
  schema = profileInputSchema,
) => {
  const result = schema.safeParse({ ...valid, ...input });
  if (result.success) return undefined;
  return result.error.issues.find((i) => i.path[0] === field)?.message;
};

describe("profileInputSchema", () => {
  it("accepts and trims a complete profile", () => {
    expect(
      profileInputSchema.parse({
        ...valid,
        name: "  SOK Malis  ",
        phone: " 012-000-042 ",
        organization: " Example Co., Ltd ",
      }),
    ).toMatchObject({ name: "SOK Malis", phone: "012-000-042", organization: "Example Co., Ltd" });
  });

  it("allows organization and position to be empty", () => {
    expect(profileInputSchema.safeParse({ ...valid, organization: "", position: "" }).success).toBe(
      true,
    );
  });

  it("requires name and phone, and validates their format", () => {
    expect(errorOf({ name: "" }, "name")).toBe("nameRequired");
    expect(errorOf({ phone: "" }, "phone")).toBe("phoneRequired");
    expect(errorOf({ phone: "12" }, "phone")).toBe("phoneInvalid");
  });

  it("rejects over-long fields", () => {
    expect(errorOf({ name: "x".repeat(101) }, "name")).toBe("nameTooLong");
    expect(errorOf({ organization: "x".repeat(121) }, "organization")).toBe("organizationTooLong");
    expect(errorOf({ position: "x".repeat(121) }, "position")).toBe("positionTooLong");
  });
});

describe("otpSchema", () => {
  it("accepts exactly six digits", () => {
    expect(otpSchema.parse({ code: " 123456 " })).toEqual({ code: "123456" });
  });

  it("rejects short, long and non-numeric codes", () => {
    for (const code of ["", "12345", "1234567", "12ab56", "12 345"]) {
      expect(otpSchema.safeParse({ code }).success).toBe(false);
    }
  });
});
