import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { AdminPlaceholder } from "@/features/admin/components/AdminPlaceholder";
import { adminNav } from "@/features/admin/nav";
import { features } from "@/lib/features";

// Client-side session guard: pages render in the browser, so skip instant-navigation validation.
export const instant = false;

type Props = PageProps<"/admin/[section]">;

// P2.0-08: stands in for Phase 2 sections until each one gets its own folder, which takes over the
// route. AdminShell already blocks a wrong role or a flag that is off; any other name is a 404.
async function findSection(params: Props["params"]) {
  const { section } = await params;
  const item = adminNav.find(({ key }) => key === section);
  return item?.feature && features[item.feature] ? item.key : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const section = await findSection(params);
  if (!section) return {};
  const t = await getTranslations("Admin");
  return { title: t(`nav.${section}`) };
}

export default async function Page({ params }: Props) {
  const section = await findSection(params);
  if (!section) notFound();
  return <AdminPlaceholder section={section} />;
}
