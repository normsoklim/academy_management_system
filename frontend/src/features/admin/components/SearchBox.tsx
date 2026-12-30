"use client";

import { useEffect, useRef } from "react";

/**
 * Header search kept in the URL. The browser owns the text while typing, because the URL updates a
 * render late and would move the cursor. The box follows the URL when that changes from outside.
 */
export function SearchBox({
  value,
  onSearch,
  label,
  placeholder,
}: {
  value: string;
  onSearch: (value: string) => void;
  label: string;
  placeholder: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const input = ref.current;
    if (input && input !== document.activeElement && input.value.trim() !== value.trim())
      input.value = value;
  }, [value]);
  return (
    <input
      ref={ref}
      type="search"
      aria-label={label}
      placeholder={placeholder}
      defaultValue={value}
      onChange={(e) => onSearch(e.target.value)}
      className="h-11 w-full rounded-[12px] border border-admin-control bg-white px-4 text-sm text-admin-ink outline-none placeholder:text-admin-muted focus-visible:border-admin-ink/40 focus-visible:ring-3 focus-visible:ring-admin-ink/20 sm:w-[270px]"
    />
  );
}
