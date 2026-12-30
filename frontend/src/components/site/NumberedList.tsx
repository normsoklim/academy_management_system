// Rows of "01  Text" separated by thin rules, as used on the About pages.
export function NumberedList({ items }: { items: string[] }) {
  return (
    <ol className="border-y border-border">
      {items.map((text, i) => (
        <li key={i} className="flex gap-6 border-border py-5 leading-relaxed not-last:border-b">
          <span className="pt-0.5 text-sm text-brand-deep">{String(i + 1).padStart(2, "0")}</span>
          <span>{text}</span>
        </li>
      ))}
    </ol>
  );
}
