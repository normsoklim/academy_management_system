"use client";

import { useRouter } from "next/navigation";
import { Fragment, type ReactNode } from "react";

/**
 * Next keeps visited pages mounted (cacheComponents), so a form would reopen with old values.
 * This starts its children clean on every new visit; back and forward still restore them.
 */
export function FreshVisit({ children }: { children: ReactNode }) {
  return <Fragment key={useRouter().bfcacheId}>{children}</Fragment>;
}
