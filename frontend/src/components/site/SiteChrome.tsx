"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import type { ReactNode } from "react";

import { features } from "@/lib/features";

/** The website's header or footer; the online LMS has its own menu in the header, and no footer. */
export function SiteChrome({ children, learn = null }: { children: ReactNode; learn?: ReactNode }) {
  const inLearn = useSelectedLayoutSegment() === "(learn)";
  return features.lms && inLearn ? learn : children;
}
