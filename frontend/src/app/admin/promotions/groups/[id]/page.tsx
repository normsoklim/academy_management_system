import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { GroupDetail } from "@/features/admin/groups/GroupDetail";

// Client-side session guard: pages render in the browser, so skip instant-navigation validation.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin");
  return { title: t("sectionTabs.groups") };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const groupId = decodeURIComponent(id);
  return <GroupDetail key={groupId} id={groupId} />;
}
