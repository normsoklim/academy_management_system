import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { FreshVisit } from "@/components/admin/FreshVisit";
import { CourseEditor } from "@/features/admin/courses/CourseEditor";

// Client-side session guard: pages render in the browser, so skip instant-navigation validation.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin");
  return { title: t("nav.courses") };
}

export default async function Page({ params, searchParams }: PageProps<"/admin/courses/[id]">) {
  const [{ id }, { saved }] = await Promise.all([params, searchParams]);
  return (
    <FreshVisit>
      <CourseEditor id={id} saved={typeof saved === "string" ? saved : undefined} />
    </FreshVisit>
  );
}
