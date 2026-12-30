import { expect, it } from "vitest";

import { creditPlayed, mergePlayed, playedSeconds, type Played } from "./watch";

it("counts every second of a video once", () => {
  const parts: Played[] = [
    [60, 90],
    [0, 10],
    [10, 20],
    [70, 80],
    [85, 100],
  ];
  expect(mergePlayed(parts)).toEqual([
    [0, 20],
    [60, 100],
  ]);
  expect(playedSeconds(parts)).toBe(60);
  // The caller's list stays as it was.
  expect(parts[0]).toEqual([60, 90]);
  expect(playedSeconds([])).toBe(0);
});

it("credits only new parts, up to the limit", () => {
  const before: Played[] = [
    [10, 20],
    [40, 50],
  ];
  expect(creditPlayed(before, [[0, 60]], 100)).toEqual([[0, 60]]);
  // A repeated part costs nothing.
  expect(creditPlayed(before, [[10, 20]], 0)).toEqual(before);
  expect(playedSeconds(creditPlayed(before, [[0, 60]], 15))).toBe(35);
  expect(creditPlayed([], [[0, 900]], 5)).toEqual([[0, 5]]);
  expect(
    creditPlayed(
      [],
      [
        [5, 8],
        [5, 8],
      ],
      6,
    ),
  ).toEqual([[5, 8]]);
});
