import { z } from "zod";

import { cambodiaDay } from "@/features/admin/registrations/rules";
import type { AdminPaymentDetail } from "@/lib/api/phase2";

import type { Mismatch } from "./api";

export type ProviderRow = { reference: string; cents: number; currency: string; date: string };

const HEADER = "provider_reference,amount,currency,date";

/** The provider's report, or the 1-based file line of the first bad row (the header is row 1). */
export function parseProviderCsv(text: string): { rows: ProviderRow[] } | { badRow: number } {
  // shortcut: no quoted commas, none of the four columns can hold one.
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.split(",").map((cell) => cell.trim().replace(/^"(.*)"$/, "$1")));
  if (lines[0].join(",").toLowerCase() !== HEADER) return { badRow: 1 };
  const rows: ProviderRow[] = [];
  for (const [index, cells] of lines.entries()) {
    if (index === 0 || cells.every((cell) => !cell)) continue;
    const [reference, amount, currency, date] = cells;
    const valid =
      cells.length === 4 &&
      reference &&
      /^-?\d{1,9}(\.\d{1,2})?$/.test(amount) &&
      /^[A-Z]{3}$/.test(currency) &&
      z.iso.date().safeParse(date).success;
    if (!valid) return { badRow: index + 1 };
    rows.push({ reference, cents: Math.round(Number(amount) * 100), currency, date });
  }
  return { rows };
}

/**
 * Compares every file row with all payments and provider refunds, by provider reference.
 * The period only decides which of our movements must be in the file.
 */
export function compareWithProvider(
  payments: AdminPaymentDetail[],
  rows: ProviderRow[],
  from: string,
  to: string,
) {
  type Move = { cents: number; at: string; counted: boolean };
  const ours = new Map<string, { paymentId: string; moves: Move[] }>();
  for (const p of payments) {
    if (!p.providerReference) continue;
    const moves = [
      ...(p.paidAt ? [{ cents: p.amountCents, at: p.paidAt }] : []),
      // Manual refunds never pass through the provider.
      ...p.refunds
        .filter((r) => r.method === "provider")
        .map((r) => ({ cents: -r.amountCents, at: r.createdAt })),
    ].map((move) => {
      const day = cambodiaDay(move.at);
      return { ...move, counted: day >= from && day <= to };
    });
    const entry = ours.get(p.providerReference) ?? { paymentId: p.id, moves: [] };
    entry.moves.push(...moves);
    ours.set(p.providerReference, entry);
  }

  const theirs = new Map<string, ProviderRow[]>();
  for (const row of rows) {
    theirs.set(row.reference, [...(theirs.get(row.reference) ?? []), row]);
  }

  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  let matchedCount = 0;
  let ourTotalCents = 0;
  const found: Omit<Mismatch, "id" | "note" | "resolvedAt" | "resolvedBy">[] = [];
  for (const reference of new Set([...ours.keys(), ...theirs.keys()])) {
    const our = ours.get(reference);
    const their = theirs.get(reference) ?? [];
    // A row may belong to a movement just outside the period (the two dates can differ).
    const unclaimed = [...(our?.moves ?? [])].sort((a, b) => Number(b.counted) - Number(a.counted));
    for (const row of their.filter((r) => r.currency === "USD")) {
      const index = unclaimed.findIndex((move) => move.cents === row.cents);
      if (index >= 0) unclaimed.splice(index, 1)[0].counted = true;
    }
    const counted = our?.moves.filter((move) => move.counted) ?? [];
    if (!counted.length && !their.length) continue;

    const ourCents = counted.length ? sum(counted.map((move) => move.cents)) : null;
    // The contract has no currency field, so another currency shows no amount rather than cents.
    const theirCents =
      their.length && their.every((r) => r.currency === "USD")
        ? sum(their.map((r) => r.cents))
        : null;
    ourTotalCents += ourCents ?? 0;
    if (ourCents !== null && ourCents === theirCents) {
      matchedCount++;
      continue;
    }
    found.push({
      kind: !their.length ? "missing_at_provider" : !our ? "missing_here" : "amount_differs",
      paymentId: our?.paymentId ?? null,
      providerReference: reference,
      ourAmountCents: ourCents,
      providerAmountCents: theirCents,
      occurredAt: counted[0]?.at ?? `${their[0].date}T00:00:00+07:00`,
    });
  }

  return {
    matchedCount,
    found,
    ourTotalCents,
    providerTotalCents: sum(rows.filter((r) => r.currency === "USD").map((r) => r.cents)),
  };
}
