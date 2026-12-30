"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { apiFetch, getAdminInquiries, getAdminRegistrations } from "@/lib/api/client";
import { can, type Role } from "@/lib/auth/permissions";
import { features } from "@/lib/features";

import type { AdminNavKey } from "../nav";

type Counts = Partial<Record<AdminNavKey, number>>;

/** Waiting items for the sidebar badges. A count that fails to load shows no badge. */
export function useNavCounts(role: Role): Counts {
  const pathname = usePathname();
  const [counts, setCounts] = useState<Counts>({});

  useEffect(() => {
    let current = true;
    async function load() {
      const academy = can(role, "academy.manage");
      const jobs: [AdminNavKey, Promise<number>][] = [];
      // shortcut: counts the full lists; replace when the API returns counts (Requests for backend).
      if (academy) {
        jobs.push(
          [
            "registrations",
            getAdminRegistrations({ status: "pending" }).then((r) => r.registrations.length),
          ],
          ["inquiries", getAdminInquiries({ status: "open" }).then((r) => r.inquiries.length)],
        );
      }
      if (features.payments && can(role, "finance.view")) {
        jobs.push([
          "payments",
          Promise.all([
            apiFetch<{ data: unknown[]; pagination: { total: number } }>(
              "/payments?limit=1&status=pending",
            ),
            apiFetch<{ data: unknown[]; pagination: { total: number } }>(
              "/payments?limit=1&status=processing",
            ),
          ]).then(([r1, r2]) => (r1.pagination.total || 0) + (r2.pagination.total || 0)),
        ]);
      }
      const results = await Promise.allSettled(jobs.map(([, job]) => job));
      if (!current) return;
      setCounts(
        Object.fromEntries(
          results.flatMap((r, i) => (r.status === "fulfilled" ? [[jobs[i][0], r.value]] : [])),
        ),
      );
    }
    void load();
    window.addEventListener("admin:changed", load); // sent by apiFetch after every saved change
    return () => {
      current = false;
      window.removeEventListener("admin:changed", load);
    };
  }, [role, pathname]);

  return counts;
}
