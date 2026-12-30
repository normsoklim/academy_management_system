import { describe, expect, it } from "vitest";

import en from "./en.json";
import km from "./km.json";

const keys = (value: object, prefix = ""): string[] =>
  Object.entries(value).flatMap(([key, child]) =>
    typeof child === "object" ? keys(child, `${prefix}${key}.`) : [`${prefix}${key}`],
  );

// Admin is English only in Phase 1.
const translated = (messages: object) =>
  keys(messages)
    .filter((key) => !/^Admin\./.test(key))
    .sort();

describe("Khmer messages", () => {
  it("have the same keys as English, so no page shows a raw key", () => {
    expect(translated(km)).toEqual(translated(en));
  });
});
