import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { BatchDetailScreen } from "@/features/admin/batches/BatchDetailScreen";

// Client-side session guard: pages render in the browser, so skip instant-navigation validation.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin");
  return { title: t("nav.batches") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BatchDetailScreen id={decodeURIComponent(id)} />;
}
