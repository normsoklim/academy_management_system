// T5.1: CSV export helper for admin tables. Pure so it is easy to test.

export type CsvValue = string | number | boolean | null | undefined;

/**
 * Spreadsheets run a cell that starts with one of these as a formula, so it gets a ' in front.
 * Some split on semicolons or tabs, and ignore our quotes then, so a cell can start inside the text.
 */
const FORMULA_START = /(?<=(?:^|[;\t\r\n])[\s"]*)[=+\-@]/g;

/** Escape one cell: quote when it contains a separator, quote or line break, and guard formulas. */
export function escapeCsvValue(value: CsvValue): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  if (typeof value === "string") text = text.replace(FORMULA_START, "'$&");
  if (/[",;\t\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

/** Build CSV text (CRLF line endings, no BOM; downloadCsv adds the BOM). */
export function buildCsv(headers: string[], rows: CsvValue[][]): string {
  return [headers, ...rows].map((row) => row.map(escapeCsvValue).join(",")).join("\r\n");
}

/** Trigger a file download in the browser. Adds a UTF-8 BOM so Excel shows Khmer and accents. */
export function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
