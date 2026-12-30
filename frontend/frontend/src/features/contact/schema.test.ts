import { describe, expect, it } from "vitest";
import { inquirySchema } from "./schema";

const valid = {
  name: "KEO Dara",
  email: "dara@example.com",
  phone: "012 000 111",
  topic: "training",
  message: "I would like to know more.",
};

function firstKey(patch: Record<string, string>) {
  const r = inquirySchema.safeParse({ ...valid, ...patch });
  return r.success ? null : r.error.issues[0].message;
}

describe("inquirySchema", () => {
  it("accepts valid input", () => {
    expect(inquirySchema.safeParse(valid).success).toBe(true);
  });
  it("allows an empty phone", () => {
    expect(inquirySchema.safeParse({ ...valid, phone: "" }).success).toBe(true);
  });
  it("trims spaces around a phone number", () => {
    expect(inquirySchema.parse({ ...valid, phone: " 012-000-123 " }).phone).toBe("012-000-123");
  });
  it("maps each rule to its key", () => {
    expect(firstKey({ name: "  " })).toBe("nameRequired");
    expect(firstKey({ name: "a".repeat(101) })).toBe("nameTooLong");
    expect(firstKey({ email: "nope" })).toBe("emailInvalid");
    expect(firstKey({ phone: "abc" })).toBe("phoneInvalid");
    expect(firstKey({ topic: "" })).toBe("topicRequired");
    expect(firstKey({ message: "short" })).toBe("messageTooShort");
    expect(firstKey({ message: "a".repeat(2001) })).toBe("messageTooLong");
  });
});
