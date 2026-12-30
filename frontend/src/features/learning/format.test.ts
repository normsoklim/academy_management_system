import { expect, it } from "vitest";

import { clock, hoursMinutes, listOf, price, tryNumber } from "./format";

it("shows a video position as a clock", () => {
  expect([0, 9, 408, 920, 3700].map(clock)).toEqual(["0:00", "0:09", "6:48", "15:20", "1:01:40"]);
});

it("splits a course length into hours and minutes", () => {
  expect(hoursMinutes(8160)).toEqual({ hours: 2, minutes: 16 });
  expect(hoursMinutes(3599)).toEqual({ hours: 1, minutes: 0 });
});

it("leaves out empty cents only", () => {
  expect([2200, 1980].map(price)).toEqual(["$22", "$19.80"]);
});

it("joins a list in both languages", () => {
  expect(listOf(["A", "B", "C"], "en")).toBe("A, B and C");
  expect(listOf(["A", "B", "C"], "km")).toBe("A, B និង C");
  expect(listOf(["A"], "km")).toBe("A");
  expect(listOf([], "km")).toBe("");
});

it("counts today's tries, and none on the day after a failed one", () => {
  const attempt = { id: "a", questions: [], answers: {}, secondsLeft: null };
  expect(tryNumber({ attempt, triesPerDay: 3, triesLeft: 3 })).toBe(1);
  expect(tryNumber({ attempt: null, triesPerDay: 3, triesLeft: 2 })).toBe(1);
  expect(tryNumber({ attempt, triesPerDay: 3, triesLeft: 2 })).toBe(2);
  expect(tryNumber({ attempt: null, triesPerDay: 3, triesLeft: 3 })).toBe(0);
  expect(tryNumber({ attempt, triesPerDay: null, triesLeft: null })).toBe(0);
});
