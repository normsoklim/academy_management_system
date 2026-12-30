import { createNavigation } from "next-intl/navigation";

import { routing } from "./routing";

// Locale-aware wrappers around Next.js navigation. Use these instead of next/link in public pages.
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
