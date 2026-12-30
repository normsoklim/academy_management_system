import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { LearnNav } from "@/features/learning/components/LearnNav";
import { features } from "@/lib/features";

// The online LMS (Phase 3). SiteChrome gives these pages their own menu and no footer.
export default function LearnLayout({ children }: { children: ReactNode }) {
  if (!features.lms) notFound();
  return (
    <div className="-mt-19 flex-1 bg-lms-bg pt-19 leading-[normal] [&_:is(h1,h2,h3)]:text-wrap">
      <LearnNav className="mx-3 mt-3 rounded-2xl bg-lms-nav md:mx-6 xl:hidden" />
      <div className="mx-auto max-w-[1312px] px-5 pt-7 pb-16 min-[701px]:px-8 min-[701px]:pt-10 min-[701px]:pb-[88px]">
        {children}
      </div>
    </div>
  );
}
