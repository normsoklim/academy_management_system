import { expect, it } from "vitest";

import { fileSchema, formatOf, MAX_FILE_BYTES } from "./schema";

it("takes only PDF and Office files without macros", () => {
  expect(["a.pdf", "a.b.DOCX", "x.pptx", "x.xlsx"].map(formatOf)).toEqual([
    "pdf",
    "word",
    "powerpoint",
    "excel",
  ]);
  expect(
    ["a.docm", "a.exe", "a.pdf.exe", "pdf", "a.html", "a.constructor", ""].map(formatOf),
  ).toEqual(Array(7).fill(null));
});

it("checks the size and the name of a file", () => {
  const file = (size: number) =>
    Object.defineProperty(new File([], "a.pdf"), "size", { value: size });
  const problem = (size: number, title = "Checklist") =>
    fileSchema.safeParse({ file: file(size), title }).error?.issues[0]?.message;
  expect(problem(MAX_FILE_BYTES)).toBeUndefined();
  expect(problem(0)).toBe("fileSize");
  expect(problem(MAX_FILE_BYTES + 1)).toBe("fileSize");
  expect(problem(1, " ")).toBe("titleRequired");
});
