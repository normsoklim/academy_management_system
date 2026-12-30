"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect } from "react";

// Scroll reveal for every page, after the motion on the firm's live site: blocks below the fold
// fade in and slide (up, or from the side in two-column rows), staggered 90 ms across a row.
// Only this script hides anything, so pages read fine without JavaScript.
const STAGGER_MS = 90;
const MIN_BLOCK = 80; // px; skips buttons, chips and breadcrumbs

type Dir = "up" | "left" | "right";

/** Blocks to reveal: items of card grids and wrapping rows, else whole sections. */
function findTargets(main: HTMLElement) {
  const targets = new Map<HTMLElement, { dir: Dir; delay: number }>();
  for (const row of main.querySelectorAll<HTMLElement>(".grid, .flex-wrap")) {
    const items = [...row.children].filter(
      (el): el is HTMLElement => el instanceof HTMLElement && el.offsetHeight >= MIN_BLOCK,
    );
    if (items.length < 2) continue;
    const columns = [
      ...new Set(items.map((el) => Math.round(el.getBoundingClientRect().left))),
    ].sort((a, b) => a - b);
    for (const el of items) {
      const col = columns.indexOf(Math.round(el.getBoundingClientRect().left));
      const dir: Dir = columns.length === 2 ? (col === 0 ? "left" : "right") : "up";
      targets.set(el, { dir, delay: columns.length > 2 ? Math.min(col, 3) * STAGGER_MS : 0 });
    }
  }
  for (const section of main.querySelectorAll<HTMLElement>("section")) {
    if (![...targets.keys()].some((el) => section.contains(el)))
      targets.set(section, { dir: "up", delay: 0 });
  }
  // Document order: an outer block comes first, so scan() can skip blocks inside a hidden one.
  return [...targets];
}

// A paused Web Animation holds the block hidden. It writes no class, style or data attribute, so
// streamed Suspense HTML that React has not hydrated yet stays exactly as the server sent it.
function hide(el: HTMLElement, dir: Dir, delay: number) {
  const side = innerWidth <= 600 ? 20 : 40;
  const from = dir === "up" ? "0 28px" : `${dir === "left" ? -side : side}px 0`;
  // One keyframe at offset 0: it animates to the element's own opacity and translate.
  const anim = el.animate([{ offset: 0, opacity: 0, translate: from }], {
    duration: 700,
    delay,
    easing: "cubic-bezier(0.2, 0.7, 0.2, 1)",
    fill: "backwards",
  });
  anim.pause();
  return anim;
}

/** The titles, texts and cards on screen, in reading order. Goes into plain layout boxes only. */
function onScreenBlocks(el: Node): HTMLElement[] {
  // A placeholder stays still; the content that replaces it comes in instead.
  if (!(el instanceof HTMLElement) || el.offsetHeight < 2 || el.matches(".animate-pulse"))
    return [];
  const { top, bottom } = el.getBoundingClientRect();
  if (top >= innerHeight || bottom <= 0) return [];
  const whole =
    el.offsetHeight < 120 ||
    !el.children.length ||
    el.matches("h1, h2, h3, p, a, form, table") ||
    getComputedStyle(el).borderRadius !== "0px"; // a card
  return whole ? [el] : [...el.children].flatMap(onScreenBlocks);
}

/** Blocks rise into place one after another. Only opacity and translate, which stay smooth. */
function enter(blocks: HTMLElement[], stagger = 70) {
  blocks.forEach((el, i) =>
    el.animate([{ offset: 0, opacity: 0, translate: "0 48px" }], {
      duration: 850,
      delay: Math.min(i, 9) * stagger,
      easing: "cubic-bezier(0.16, 1, 0.3, 1)",
      fill: "backwards",
    }),
  );
}

// Kept outside the component: a language switch can mount the layout again.
let shownPath: string | undefined;

export function ScrollReveal() {
  const pathname = usePathname();

  // Before paint, or the page would flash first.
  useLayoutEffect(() => {
    const opened = shownPath !== undefined && shownPath !== pathname;
    shownPath = pathname;
    if (!opened || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const main = document.getElementById("main-content");
    if (!main) return;
    const entered = [...main.children].flatMap(onScreenBlocks);
    enter(entered);
    // Content that arrives while the page opens, such as the course cards, comes in the same way.
    const late = new MutationObserver((changes) => {
      const blocks = changes
        .flatMap((change) => [...change.addedNodes])
        .filter((node) => !entered.some((el) => el.contains(node)))
        .flatMap(onScreenBlocks);
      entered.push(...blocks);
      enter(blocks, 25); // quicker, as its placeholder is gone already
    });
    late.observe(main, { childList: true, subtree: true });
    const stop = setTimeout(() => late.disconnect(), 2000);
    return () => {
      clearTimeout(stop);
      late.disconnect();
    };
  }, [pathname]);

  useEffect(() => {
    const main = document.getElementById("main-content");
    if (!main || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const pending = new Map<Element, Animation>();
    const reveal = (el: Element, now = false) => {
      const anim = pending.get(el);
      if (now) anim?.finish();
      else anim?.play();
      pending.delete(el);
      observer.unobserve(el);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          // In view, or already scrolled past (scroll restored on back): show it.
          if (e.isIntersecting || e.boundingClientRect.bottom < 0) reveal(e.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    // Keyboard focus never lands in an invisible block.
    const onFocus = (e: FocusEvent) => {
      for (const el of pending.keys()) if (el.contains(e.target as Node)) reveal(el, true);
    };
    main.addEventListener("focusin", onFocus);

    // Each block is decided once: hidden until scrolled to, or left alone if already on screen.
    const handled = new WeakSet<HTMLElement>();
    const scan = () => {
      for (const [el, { dir, delay }] of findTargets(main)) {
        // Inside a block that is still hidden: that block brings it in.
        if (handled.has(el) || [...pending.keys()].some((p) => p !== el && p.contains(el)))
          continue;
        handled.add(el);
        if (el.getBoundingClientRect().top < innerHeight) continue; // already on screen
        pending.set(el, hide(el, dir, delay));
        observer.observe(el);
      }
    };
    // After web fonts load, so "already on screen" is judged on the final layout.
    let frame = 0;
    void document.fonts.ready.then(() => (frame = requestAnimationFrame(scan)));
    // Content that streams in later (Suspense, catalog filters) gets the same treatment.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const mutations = new MutationObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(scan, 150);
    });
    mutations.observe(main, { childList: true, subtree: true });

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      mutations.disconnect();
      observer.disconnect();
      main.removeEventListener("focusin", onFocus);
      // Never leave content hidden when the page changes.
      pending.forEach((anim) => anim.cancel());
    };
  }, [pathname]);

  return null;
}
