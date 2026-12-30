"use client";

import { useTranslations } from "next-intl";
import { createContext, useContext, useState, type ReactNode } from "react";

import { formatCents } from "@/lib/api/phase2";

const PercentContext = createContext<[number, (percent: number) => void]>([10, () => undefined]);

/** The member discount from GET /api/membership/plan. PlanCard loads the plan and sets it. */
export function MemberPercentProvider({ children }: { children: ReactNode }) {
  const state = useState(10);
  return <PercentContext value={state}>{children}</PercentContext>;
}
export const useMemberPercent = () => useContext(PercentContext);

type Key = "hero.lead" | "steps.register.text" | "example.discount" | "stacking.member";
/** A Membership message that names the percentage. */
export function PercentText({ id }: { id: Key }) {
  const t = useTranslations("Membership");
  return t(id, { percent: useMemberPercent()[0] });
}

const EXAMPLE_CENTS = 4000;
/** The made-up $40 example on the page. Nothing is charged from it. */
export function ExampleAmount({ of }: { of: "full" | "discount" | "total" }) {
  const off = Math.round((EXAMPLE_CENTS * useMemberPercent()[0]) / 100);
  if (of === "discount") return `− ${formatCents(off)}`;
  return formatCents(of === "full" ? EXAMPLE_CENTS : EXAMPLE_CENTS - off);
}
