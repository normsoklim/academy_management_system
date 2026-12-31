"use client";

import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

/** px from the top of the screen: under the header and this bar. Matches `scroll-mt-36`. */
const LINE = 160;

/** Links to the parts of a long page. Stays under the header and marks the part being read. */
export function SectionNav({
  label,
  items,
}: {
  label: string;
  items: { id: string; label: string }[];
}) {
  const [active, setActive] = useState(items[0]?.id);
  const list = useRef<HTMLUListElement>(null);
  const ids = items.map((item) => item.id).join(" ");

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const all = ids.split(" ");
      const atEnd = scrollY > 0 && innerHeight + scrollY >= document.body.scrollHeight - 2;
      const past = all.filter((id) => {
        const top = document.getElementById(id)?.getBoundingClientRect().top;
        return top !== undefined && (atEnd ? top < innerHeight : top <= LINE);
      });
      setActive(past.at(-1) ?? all[0]);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(update);
    };
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", onScroll);
    };
  }, [ids]);

  // On a phone the row is wider than the screen: keep the marked link in it. Moves the row only.
  useEffect(() => {
    const row = list.current;
    const link = row?.querySelector<HTMLElement>("[aria-current]");
    if (row && link) row.scrollTo({ left: link.offsetLeft - 16 });
  }, [active]);

  return (
    <nav
      aria-label={label}
      className="sticky top-19 z-20 -mx-4 mt-6 border-b border-border bg-background px-4 md:-mx-6 md:px-6 lg:mx-0 lg:px-0"
    >
      <ul
        ref={list}
        className="relative flex gap-6 overflow-x-auto [scrollbar-width:none] sm:gap-8"
      >
        {items.map(({ id, label }) => (
          <li key={id} className="shrink-0">
            <a
              href={`#${id}`}
              aria-current={active === id ? "location" : undefined}
              className={cn(
                "flex h-14 items-center border-b-[3px] pt-[3px] text-sm font-semibold whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset",
                active === id
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
