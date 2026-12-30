"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button } from "@/components/admin/button";
import { errorStatus } from "@/features/auth/components/FormParts";
import { getAdminStudents, getStaffUsers } from "@/lib/api/client";
import type { Role } from "@/lib/auth/permissions";
import { cn } from "@/lib/utils";

import { ADMIN_BTN_OUTLINE } from "../components/AdminPage";
import { CARD, SMALL_BTN } from "./parts";
import { access, AREAS, ROLES, type Area } from "./roles";

const TONE = {
  full: "text-[#166534]",
  view: "text-[#4c4944]",
  own: "text-[#4c4944]",
  none: "text-admin-muted",
};
const CELL = "border-b border-admin-line px-2 py-3 align-middle";
const HEAD = "border-b border-admin-border px-2 py-2.5";

export function RoleMatrix() {
  const t = useTranslations("Admin");
  const tAccess = useTranslations("Admin.settings.access");
  const [people, setPeople] = useState<Record<(typeof ROLES)[number], number> | "error" | null>(
    null,
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([getStaffUsers(), getAdminStudents()]).then(
      ([{ users }, { students }]) => {
        const count = (role: Role) => users.filter((u) => u.role === role).length;
        if (active)
          setPeople({
            admin: count("admin"),
            coordinator: count("coordinator"),
            finance: count("finance"),
            trainer: count("trainer"),
            student: students.length,
          });
      },
      (e) => active && errorStatus(e) !== 401 && setPeople("error"),
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  return (
    <section className={CARD}>
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h2 className="text-lg/[normal] font-bold">{tAccess("title")}</h2>
        <span className="text-[12px] text-admin-muted">{tAccess("fixed")}</span>
      </div>
      {people === "error" ? (
        <div role="alert" className="mt-3 flex flex-wrap items-center gap-3">
          <p className="text-[13px] font-semibold text-destructive">{tAccess("peopleError")}</p>
          <Button
            type="button"
            variant="outline"
            className={cn(SMALL_BTN, ADMIN_BTN_OUTLINE)}
            onClick={() => {
              setPeople(null);
              setAttempt((n) => n + 1);
            }}
          >
            {tAccess("retry")}
          </Button>
        </div>
      ) : null}
      <div
        className="relative mt-3.5 overflow-x-auto outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20"
        tabIndex={0}
        role="region"
        aria-label={tAccess("title")}
      >
        <table className="w-full min-w-[760px] border-collapse text-[13px]">
          <caption className="sr-only">{tAccess("title")}</caption>
          <thead className="text-[11px] tracking-[0.6px] text-admin-muted uppercase">
            <tr>
              <th scope="col" className={cn(HEAD, "text-left")}>
                {tAccess("role")}
              </th>
              {(Object.keys(AREAS) as Area[]).map((area) => (
                <th key={area} scope="col" className={cn(HEAD, "text-center")}>
                  {tAccess(`areas.${area}`)}
                </th>
              ))}
              <th scope="col" className={cn(HEAD, "text-right")}>
                {tAccess("people")}
              </th>
            </tr>
          </thead>
          <tbody>
            {ROLES.map((role) => (
              <tr key={role}>
                <th scope="row" className={cn(CELL, "text-left font-normal")}>
                  <span className="block font-semibold">{t(`roles.${role}`)}</span>
                  <span className="mt-0.5 block text-[11px] text-admin-muted">
                    {tAccess(`descriptions.${role}`)}
                  </span>
                </th>
                {(Object.keys(AREAS) as Area[]).map((area) => {
                  const level = access(role, area);
                  return (
                    <td
                      key={area}
                      className={cn(CELL, "text-center text-[12px] font-bold", TONE[level])}
                    >
                      {level === "none" ? (
                        <>
                          <span aria-hidden="true">–</span>
                          <span className="sr-only">{tAccess("level.none")}</span>
                        </>
                      ) : (
                        tAccess(`level.${level}`)
                      )}
                    </td>
                  );
                })}
                <td className={cn(CELL, "text-right tabular-nums")}>
                  {people && people !== "error" ? people[role] : "…"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3.5 text-[12px] text-admin-muted">{tAccess("legend")}</p>
    </section>
  );
}
