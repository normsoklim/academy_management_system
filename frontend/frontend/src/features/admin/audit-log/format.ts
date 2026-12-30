import { formatCents, type AuditEntry } from "@/lib/api/phase2";

/** "plan_price.set" style codes read as words when there is no message for them. */
export function actionLabel(action: string) {
  const words = action.replace(/[._]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function changeValue(value: unknown, field = "") {
  if (value === null || value === undefined || value === "") return "–";
  if (field.endsWith("Cents") && typeof value === "number") return formatCents(value);
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

const PRICING = /^(discountStacking|memberPercent|earlyBirdPercent|earlyBirdDays|groupTiers)$/;

/** Which part of Settings a change entry touched. */
export function settingsArea({ changes }: Pick<AuditEntry, "changes">) {
  const all = (test: (field: string) => boolean) =>
    changes.length > 0 && changes.every((c) => test(c.field));
  if (all((f) => PRICING.test(f))) return "pricing";
  if (all((f) => f.startsWith("notifications."))) return "notifications";
  if (all((f) => f.startsWith("academy."))) return "academy";
  return "settings";
}
