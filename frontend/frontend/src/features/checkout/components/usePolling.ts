import { useEffect, useRef, useState } from "react";

import { getCheckout, type CheckoutOrder } from "../api";

const POLL_MS = 4000;
const RETRY_MS = 15_000;

/** Asks the API every few seconds while the page is visible. True while it cannot be reached. */
export function usePolling(payToken: string, onOrder: (order: CheckoutOrder) => void) {
  const [offline, setOffline] = useState(false);
  const report = useRef(onOrder);
  useEffect(() => {
    report.current = onOrder;
  }, [onOrder]);

  useEffect(() => {
    let active = true;
    let running = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function poll() {
      clearTimeout(timer);
      if (running || document.hidden) return;
      running = true;
      let wait = POLL_MS;
      try {
        const { order } = await getCheckout(payToken);
        if (!active) return;
        setOffline(false);
        report.current(order);
      } catch {
        // One failed check says nothing about the payment, so keep asking, less often.
        if (!active) return;
        setOffline(true);
        wait = RETRY_MS;
      } finally {
        running = false;
      }
      timer = setTimeout(() => void poll(), wait);
    }

    // Coming back from the banking app checks at once.
    const onVisible = () => void poll();
    document.addEventListener("visibilitychange", onVisible);
    timer = setTimeout(() => void poll(), POLL_MS);
    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [payToken]);
  return offline;
}
