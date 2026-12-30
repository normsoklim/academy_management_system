import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { FreshVisit } from "@/components/admin/FreshVisit";
import { EventEditor } from "@/features/admin/events/EventEditor";

// Client-side session guard: pages render in the browser, so skip instant-navigation validation.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin.events.editor");
  return { title: t("newTitle") };
}

export default function Page() {
  return (
    <FreshVisit>
      <EventEditor />
    </FreshVisit>
  );
}
