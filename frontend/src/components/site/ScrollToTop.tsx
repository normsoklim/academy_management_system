"use client";

import { useEffect } from "react";

const DURATION_MS = 1400;

/** Glides to the top, or jumps for people who ask their device for less motion. */
export function scrollToTop() {
  let from = window.scrollY;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return window.scrollTo(0, 0);
  if (from === 0) return;

  // Not `behavior: "smooth"`: browsers give no way to slow it down.
  const visitor = new AbortController();
  for (const type of ["wheel", "touchstart", "pointerdown", "keydown"])
    window.addEventListener(type, () => visitor.abort(), { passive: true, signal: visitor.signal });
  const path = window.location.pathname;
  const begin = performance.now();
  let last = from;
  let left = 1; // share of the way still to go
  const step = (now: number) => {
    // The visitor scrolls or opens another page: leave the position to them.
    if (visitor.signal.aborted || window.location.pathname !== path) return visitor.abort();
    // Content that loads above makes the browser move the page: glide on from there, not back.
    if (Math.abs(window.scrollY - last) > 2) from = window.scrollY / left;
    const t = Math.min(Math.max((now - begin) / DURATION_MS, 0), 1);
    const eased = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
    left = 1 - eased;
    window.scrollTo(0, from * left);
    last = window.scrollY;
    if (t < 1) requestAnimationFrame(step);
    else visitor.abort();
  };
  requestAnimationFrame(step);
}

// Once per document: a language switch can mount the layout again without a refresh.
let handled = false;

/** After a refresh, goes to the top. Back and forward keep their place, and so do #links. */
export function ScrollToTopOnRefresh() {
  useEffect(() => {
    if (handled) return;
    handled = true;
    const [entry] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    if (entry?.type !== "reload" || window.location.hash) return;
    // The browser restores the old position around the load event, so start after it.
    const start = () => setTimeout(scrollToTop, 100);
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
  }, []);

  return null;
}
