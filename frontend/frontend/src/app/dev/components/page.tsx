import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ComponentsShowcase } from "@/features/dev/ComponentsShowcase";

// Developer reference for T1.3. English-only and hidden in production, so strings stay inline.
export const metadata: Metadata = { title: "Base components", robots: { index: false } };

export default function ComponentsPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return <ComponentsShowcase />;
}
