"use client";

import { useEffect, useState } from "react";

import { getQuote, type Quote, type QuoteRequest } from "@/lib/api/phase2";
import { useSession } from "@/lib/auth/session";

/**
 * The API's price for a choice. `quote` is null while it loads, when it fails and when `request`
 * is null.
 * Only a preview: the price that counts is the one the API stores with the order.
 */
export function useQuote(request: QuoteRequest | null): { quote: Quote | null; failed: boolean } {
  const { status } = useSession();
  const [answer, setAnswer] = useState<{ key: string; quote: Quote | null } | null>(null);
  // The session decides the member price, so a sign-in asks again.
  const key = request && status !== "loading" ? JSON.stringify([status, request]) : null;

  useEffect(() => {
    if (!key) return;
    let active = true;
    const [, body] = JSON.parse(key) as [string, QuoteRequest];
    getQuote(body).then(
      ({ quote }) => active && setAnswer({ key, quote }),
      () => active && setAnswer({ key, quote: null }),
    );
    return () => {
      active = false;
    };
  }, [key]);

  const current = answer && answer.key === key ? answer : null;
  return { quote: current?.quote ?? null, failed: current !== null && !current.quote };
}
