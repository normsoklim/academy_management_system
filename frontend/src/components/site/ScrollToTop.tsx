"use client";

import { useEffect } from "react";

const MAX_DURATION_MS = 1800;
const MAX_FRAME_MS = 32;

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
  const duration = Math.min(800 + from / 5, MAX_DURATION_MS);
  let before = performance.now();
  let elapsed = 0;
  let last = from;
  let left = 1; // share of the way still to go
  const step = (now: number) => {
    // The visitor scrolls or opens another page: leave the position to them.
    if (visitor.signal.aborted || window.location.pathname !== path) return visitor.abort();
    // Content that loads above makes the browser move the page: glide on from there, not back.
    if (Math.abs(window.scrollY - last) > 2) from = window.scrollY / left;
    // After a slow frame (the page is still starting up), go on from there instead of leaping ahead.
    elapsed += Math.min(Math.max(now - before, 0), MAX_FRAME_MS);
    before = now;
    const t = Math.min(elapsed / duration, 1);
    // A sine curve: steeper ones rush through the middle, and long pages then seem to stutter.
    left = (1 + Math.cos(Math.PI * t)) / 2;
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
