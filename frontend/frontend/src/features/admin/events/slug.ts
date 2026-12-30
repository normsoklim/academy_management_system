/**
 * T5.8a: event URL slug, made once on create from the title and the start year
 * ("Tax Updates: Breakfast Talk", 2027 → "tax-updates-breakfast-talk-2027"). A clash gets
 * "-2", "-3"… Slugs never change after create, so links that were shared keep working.
 */
export function nextEventSlug(title: string, year: number, existingSlugs: Iterable<string>) {
  const words = title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
  const base = `${words || "event"}-${year}`;
  const taken = new Set(existingSlugs);
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}
