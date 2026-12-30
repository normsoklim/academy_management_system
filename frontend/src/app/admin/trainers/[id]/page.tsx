import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { FreshVisit } from "@/components/admin/FreshVisit";
import { TrainerEditor } from "@/features/admin/trainers/TrainerEditor";

// Client-side session guard: pages render in the browser, so skip instant-navigation validation.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin");
  return { title: t("nav.trainers") };
}

export default async function Page({ params, searchParams }: PageProps<"/admin/trainers/[id]">) {
  const [{ id }, { saved }] = await Promise.all([params, searchParams]);
  return (
    <FreshVisit>
      <TrainerEditor id={id} saved={typeof saved === "string" ? saved : undefined} />
    </FreshVisit>
  );
}
