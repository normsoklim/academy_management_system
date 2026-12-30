/** Where a typed certificate number, code or pasted check link goes. Null when there is nothing. */
export function verifyHref(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  if (/^cert-\d{4}-\d{5,}$/i.test(value)) return `/verify?number=${value.toUpperCase()}`;
  const number = value.match(/\/verify\/?\?(?:.*&)?number=(cert-\d{4}-\d{5,})/i)?.[1];
  if (number) return `/verify?number=${number.toUpperCase()}`;
  // Only plain letters, digits, - and _ : a backslash or dots could lead away from /verify.
  const linked = value.match(/\/verify\/([\w-]+)\/?(?:[?#\s]|$)/)?.[1];
  if (linked) return `/verify/${linked}`;
  return /^\.+$/.test(value) ? null : `/verify/${encodeURIComponent(value)}`;
}
