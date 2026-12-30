import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { UsersScreen } from "@/features/admin/users/UsersScreen";

// Client-side session guard: pages render in the browser, so skip instant-navigation validation.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin");
  return { title: t("nav.users") };
}

export default function Page() {
  return <UsersScreen />;
}
