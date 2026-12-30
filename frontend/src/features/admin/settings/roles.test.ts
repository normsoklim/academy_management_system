import { describe, expect, it } from "vitest";

import { access, AREAS, ROLES, type Area } from "./roles";
import { pricingSchema } from "./schema";

const row = (role: (typeof ROLES)[number]) =>
  (Object.keys(AREAS) as Area[]).map((area) => access(role, area));

describe("roles table", () => {
  it("follows the permission table", () => {
    // site, courses, registrations, payments, certificates, reports, users
    expect(row("admin")).toEqual(["full", "full", "full", "view", "full", "full", "full"]);
    expect(row("coordinator")).toEqual(["full", "full", "full", "none", "view", "full", "none"]);
    expect(row("finance")).toEqual(["none", "none", "none", "full", "none", "view", "none"]);
    expect(row("trainer")).toEqual(["none", "own", "own", "none", "none", "none", "none"]);
    expect(row("student")).toEqual(["none", "none", "own", "own", "own", "none", "none"]);
  });
});

describe("pricing form", () => {
  const parse = (memberPercent: string, earlyBirdDays: string) =>
    pricingSchema.safeParse({
      discountStacking: false,
      memberPercent,
      earlyBirdPercent: "20",
      earlyBirdDays,
    });

  it("reads numbers with their units and refuses other text", () => {
    expect(parse("10%", "14 days before the batch starts").data).toMatchObject({
      memberPercent: 10,
      earlyBirdDays: 14,
    });
    expect(parse("10.5%", "14").success).toBe(false);
    expect(parse("101%", "14").success).toBe(false);
    expect(parse("10", "2 weeks").success).toBe(false);
  });
});
