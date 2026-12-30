import { describe, expect, it } from "vitest";

import { actionLabel, changeValue, settingsArea } from "./format";

const area = (...fields: string[]) =>
  settingsArea({ changes: fields.map((field) => ({ field, from: 1, to: 2 })) });

describe("audit log wording", () => {
  it("names the part of settings that changed", () => {
    expect(area("earlyBirdPercent", "memberPercent")).toBe("pricing");
    expect(area("notifications.newProof")).toBe("notifications");
    expect(area("academy.name")).toBe("academy");
    expect(area("memberPercent", "khqrHoldMinutes")).toBe("settings");
    expect(area()).toBe("settings");
  });

  it("shows cents as dollars", () => {
    expect(changeValue(4000, "refundedCents")).toBe("$40.00");
    expect(changeValue(null, "priceCents")).toBe("–");
    expect(changeValue(40, "maxUses")).toBe("40");
  });

  it("falls back to readable action codes", () => {
    expect(actionLabel("plan_price.set")).toBe("Plan price set");
  });
});
