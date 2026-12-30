"use client";

import { useEffect } from "react";

// Attendance and results can both be unsaved; one click asks once.
const asked = new WeakSet<Event>();

/** Asks before a reload, a closed tab, an in-app link or a log out throws away unsaved work. */
export function useLeaveGuard(dirty: boolean | (() => boolean), message: string) {
  useEffect(() => {
    if (!dirty) return;
    const unsaved = () => (typeof dirty === "function" ? dirty() : true);
    // Already asked, so the page load that follows must not ask again.
    let accepted = false;
    const unload = (event: BeforeUnloadEvent) => {
      if (!accepted && unsaved()) event.preventDefault();
    };
    const ask = (event: Event) => {
      if (asked.has(event) || !unsaved()) return !event.defaultPrevented;
      asked.add(event);
      if (window.confirm(message)) return true;
      event.preventDefault();
      event.stopPropagation();
      return false;
    };
    const click = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey) return;
      if (event.shiftKey || event.altKey) return;
      const link = (event.target as Element).closest?.("a[href]");
      // A new tab or an anchor on this page loses nothing.
      if (!link || link.getAttribute("target") === "_blank") return;
      if (link.getAttribute("href")?.startsWith("#")) return;
      if (!ask(event)) return;
      accepted = true;
      // Still here a moment later: the link stayed on this page, so guard it again.
      setTimeout(() => (accepted = false), 1000);
    };
    const logout = (event: Event) => {
      accepted = ask(event);
    };
    window.addEventListener("beforeunload", unload);
    window.addEventListener("click", click, true);
    // Still signed in and on this page, so guard it again.
    const logoutFailed = () => (accepted = false);
    window.addEventListener("admin:logout", logout);
    window.addEventListener("admin:logout-failed", logoutFailed);
    return () => {
      window.removeEventListener("beforeunload", unload);
      window.removeEventListener("click", click, true);
      window.removeEventListener("admin:logout", logout);
      window.removeEventListener("admin:logout-failed", logoutFailed);
    };
  }, [dirty, message]);
}
