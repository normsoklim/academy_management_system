import { describe, expect, it } from "vitest";

import { toBatchInput, toGenerateInput, toSessionInput } from "./forms";
import { batchSchema, generateSchema, sessionSchema } from "./schema";

describe("batch form values", () => {
  it("sends Cambodia times and null for empty optional fields", () => {
    const session = toSessionInput({
      startsAt: "2027-01-05T18:00",
      endsAt: "2027-01-05T20:00",
      topic: "",
      location: "  ",
      meetingUrl: "",
    });
    expect(session).toMatchObject({
      startsAt: "2027-01-05T18:00:00+07:00",
      location: null,
      meetingUrl: null,
    });
    expect(sessionSchema.safeParse(session).success).toBe(true);
  });

  it("rejects empty dates", () => {
    const input = toBatchInput({
      startsAt: "",
      endsAt: "",
      deadline: "",
      capacity: 10,
      venue: "Room 1",
      meetingUrl: "",
    });
    expect(batchSchema.safeParse(input).success).toBe(false);
  });

  it("turns ticked weekdays into numbers, and none into an error", () => {
    const values = {
      weekdays: ["1", "3"],
      startTime: "18:00",
      endTime: "20:00",
      from: "2027-01-04",
      to: "2027-01-29",
      topic: "",
      location: "",
      meetingUrl: "",
      replace: false,
    };
    expect(toGenerateInput(values).weekdays).toEqual([1, 3]);
    expect(generateSchema.safeParse(toGenerateInput(values)).success).toBe(true);
    const none = toGenerateInput({ ...values, weekdays: false });
    expect(generateSchema.safeParse(none).success).toBe(false);
  });
});
