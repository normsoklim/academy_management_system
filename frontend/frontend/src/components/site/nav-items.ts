import type { Messages } from "next-intl";
import { BookOpen, GraduationCap, Info, Star, Mail } from "lucide-react";
import type { SVGProps } from "react";

import { features } from "@/lib/features";

type NavKey = keyof Messages["Nav"];

export type NavIcon = React.ComponentType<SVGProps<SVGSVGElement>>;

export type NavLink = { key: NavKey; href: string; icon?: NavIcon };
export type NavGroup = { key: NavKey; links: NavLink[]; activePrefixes: string[]; icon?: NavIcon };
export type NavEntry = NavLink | NavGroup;

// Main navigation from the prototype. News is hidden (D11); video courses and the certificate check come with their flags.
export const mainNav: NavEntry[] = [
  {
    key: "training",
    icon: GraduationCap,
    activePrefixes: ["/courses", "/events"],
    links: [
      { key: "allCourses", href: "/courses" },
      { key: "onlineLearning", href: "/courses?format=online_live" },
      ...(features.lms
        ? [{ key: "videoCourses" as const, href: "/courses?format=online_video" }]
        : []),
      { key: "events", href: "/events" },
    ],
  },
  {
    key: "about",
    icon: Info,
    activePrefixes: ["/about", "/trainers", ...(features.certificates ? ["/verify"] : [])],
    links: [
      { key: "whoWeAre", href: "/about" },
      { key: "whatWeDo", href: "/about/what-we-do" },
      { key: "trainers", href: "/trainers" },
      ...(features.certificates ? [{ key: "verify" as const, href: "/verify" }] : []),
    ],
  },
  ...(features.lms
    ? [{ key: "myLearning" as const, href: "/learn", icon: BookOpen }]
    : []),
  { key: "membership", icon: Star, href: "/membership" },
  { key: "contact", icon: Mail, href: "/contact" },
];

export function isGroup(entry: NavEntry): entry is NavGroup {
  return "links" in entry;
}

export function isLink(entry: NavEntry): entry is NavLink {
  return !isGroup(entry);
}

// The group link for this page: exact path and query first (Online learning), else the bare path (All courses).
export function currentLink(links: NavLink[], pathname: string, search: string) {
  // The catalog filter form also sends its empty fields.
  const filled = [...new URLSearchParams(search)].filter(([, value]) => value);
  const query = new URLSearchParams(filled).toString();
  const here = query ? `${pathname}?${query}` : pathname;
  return links.find((l) => l.href === here) ?? links.find((l) => l.href === pathname);
}

export function isActive(pathname: string, prefixes: string[]) {
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
