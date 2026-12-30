import { useState } from "react";

import { ApiError } from "@/lib/api/client";
import type { PaymentMethod } from "@/lib/api/phase2";

import { getCheckout, startPayment, type CheckoutOrder } from "../api";

export const statusOf = (e: unknown) => (e instanceof ApiError ? e.status : 0);

/** Starts or switches the method. `failure` is a key under `Checkout.start.failure`. */
export function useStartPayment(payToken: string, onOrder: (order: CheckoutOrder) => void) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<"provider" | "generic" | "transfer" | null>(null);

  async function start(method: PaymentMethod) {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    try {
      onOrder((await startPayment(payToken, method)).order);
    } catch (e) {
      // 409: paid, in review or closed since this page loaded. Show what is true now.
      const fresh = statusOf(e) === 409 ? await getCheckout(payToken).catch(() => null) : null;
      if (fresh) onOrder(fresh.order);
      else
        setFailure(statusOf(e) === 502 ? "provider" : method === "khqr" ? "generic" : "transfer");
    }
    setBusy(false);
  }

  return { busy, failure, start };
}
