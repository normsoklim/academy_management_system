import { describe, expect, it } from "vitest";

import { buildCsv, escapeCsvValue } from "./csv";

describe("CSV export", () => {
  it("escapes commas, quotes and line breaks", () => {
    expect(escapeCsvValue("SOK, Malis")).toBe('"SOK, Malis"');
    expect(escapeCsvValue('He said "hi"')).toBe('"He said ""hi"""');
    expect(escapeCsvValue("line 1\nline 2")).toBe('"line 1\nline 2"');
  });

  it("keeps plain values unchanged and empties missing ones", () => {
    expect(escapeCsvValue("ENR-2026-000001")).toBe("ENR-2026-000001");
    expect(escapeCsvValue(25)).toBe("25");
    expect(escapeCsvValue(null)).toBe("");
    expect(escapeCsvValue(undefined)).toBe("");
  });

  it("guards cells that Excel could run as formulas", () => {
    expect(escapeCsvValue("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(escapeCsvValue("+855 12 000 000")).toBe("'+855 12 000 000");
    expect(escapeCsvValue("@cmd")).toBe("'@cmd");
    expect(escapeCsvValue(-5)).toBe("-5");
  });

  it("guards formulas after a separator that other spreadsheets split on", () => {
    expect(escapeCsvValue("x;=1+1")).toBe(`"x;'=1+1"`);
    expect(escapeCsvValue("x\t=1+1")).toBe(`"x\t'=1+1"`);
    expect(escapeCsvValue("x\n=1+1")).toBe(`"x\n'=1+1"`);
    expect(escapeCsvValue("x\r\n @cmd")).toBe(`"x\r\n '@cmd"`);
    expect(escapeCsvValue('x;"=1+1"')).toBe(`"x;""'=1+1"""`);
    expect(escapeCsvValue("\n=1")).toBe(`"\n'=1"`);
    expect(escapeCsvValue("a-b; c = d")).toBe('"a-b; c = d"');
  });

  it("builds CRLF rows with a header line", () => {
    const csv = buildCsv(
      ["Reference", "Name", "Fee"],
      [
        ["ENR-2026-000001", "SOK, Malis", 25],
        ["ENR-2026-000002", "CHAN Rithy", 30],
      ],
    );
    expect(csv).toBe(
      'Reference,Name,Fee\r\nENR-2026-000001,"SOK, Malis",25\r\nENR-2026-000002,CHAN Rithy,30',
    );
  });
});
