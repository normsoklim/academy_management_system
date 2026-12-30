import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { RegistrationDetail } from "@/features/admin/registrations/RegistrationDetail";

// Client-side session guard: pages render in the browser, so skip instant-navigation validation.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin");
  return { title: t("nav.registrations") };
}

export default async function Page({ params }: PageProps<"/admin/registrations/[reference]">) {
  const { reference } = await params;
  return <RegistrationDetail reference={decodeURIComponent(reference)} />;
}
