import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { PaymentDetail } from "@/features/admin/payments/PaymentDetail";

// Client-side session guard: pages render in the browser, so skip instant-navigation validation.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin");
  return { title: t("nav.payments") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PaymentDetail id={decodeURIComponent(id)} />;
}
