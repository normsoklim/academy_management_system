import { notFound } from "next/navigation";

// Sends unknown URLs under a locale to [locale]/not-found.tsx (next-intl pattern).
export default function CatchAllPage() {
  notFound();
}

// Every response is a 404, so skip instant-navigation validation: notFound() would otherwise
// be reported as an error preventing the segment from rendering during validation.
export const instant = false;
