"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Switch } from "@/components/ui/switch";
import { errorStatus } from "@/features/auth/components/FormParts";
import { formatCents } from "@/lib/api/phase2";
import { cn } from "@/lib/utils";

import { checkPrice, usd, type PriceCheckResult, type PromoCode } from "./codes";
import { FIELD } from "./NewCodeForm";

const SIZES = [1, 2, 5, 10] as const;
const ROW = "flex items-center justify-between gap-3 border-t border-admin-line text-[13px]";

/** Asks the API what a student would pay for the sample course. Nothing is priced here. */
export function CodePriceCheck({ codes }: { codes?: PromoCode[] }) {
  const t = useTranslations("Admin.promotions.codes");
  const [isMember, setMember] = useState(true);
  const [earlyBird, setEarlyBird] = useState(true);
  const [attendeeCount, setCount] = useState<number>(1);
  // null until the list arrives; then fixed, so a status change does not move the selection.
  const [picked, setPicked] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; check: PriceCheckResult | null } | null>(
    null,
  );

  if (picked === null && codes) setPicked(codes.find((c) => c.status === "live")?.code ?? "");
  const code = picked ?? "";
  const choices = (codes ?? []).filter(
    (c) => c.code === code || ["live", "scheduled", "paused"].includes(c.status),
  );
  // The statuses are part of the key, so a pause asks again. No key until the list is here.
  const key =
    picked === null
      ? ""
      : JSON.stringify([
          { isMember, earlyBird, attendeeCount, code: code || null },
          codes?.map((c) => c.status),
          attempt,
        ]);

  useEffect(() => {
    if (!key) return;
    let active = true;
    checkPrice(JSON.parse(key)[0]).then(
      ({ check }) => active && setResult({ key, check }),
      (e) => active && errorStatus(e) !== 401 && setResult({ key, check: null }),
    );
    return () => {
      active = false;
    };
  }, [key]);

  const current = result?.key === key ? result : null;
  // The last answer stays while the next one loads, so the box does not jump.
  const check = current ? current.check : result?.check;
  const winner = check?.lines.find((l) => l.applied);
  const refused = check?.code && check.code.status !== "live" ? check.code : null;

  return (
    <section aria-labelledby="price-check">
      <h2 id="price-check" className="text-lg leading-tight font-bold tracking-normal">
        {t("check.title")}
      </h2>
      <p className="mt-1.5 mb-3.5 text-[13px] leading-relaxed text-admin-muted">
        {t("check.text")}
      </p>
      <label className={cn(ROW, "min-h-[46px] cursor-pointer")}>
        {t("check.member")}
        <Switch checked={isMember} onChange={(e) => setMember(e.target.checked)} />
      </label>
      <label className={cn(ROW, "min-h-[46px] cursor-pointer")}>
        {t("check.earlyBird")}
        <Switch checked={earlyBird} onChange={(e) => setEarlyBird(e.target.checked)} />
      </label>
      <div className={cn(ROW, "min-h-[52px]")}>
        <label htmlFor="pc-group">{t("check.group")}</label>
        <select
          id="pc-group"
          className={cn(FIELD, "w-40")}
          value={attendeeCount}
          onChange={(e) => setCount(Number(e.target.value))}
        >
          {SIZES.map((n) => (
            <option key={n} value={n}>
              {t(`check.size.${n}`)}
            </option>
          ))}
        </select>
      </div>
      <div className={cn(ROW, "min-h-[52px]")}>
        <label htmlFor="pc-code">{t("check.code")}</label>
        <select
          id="pc-code"
          className={cn(FIELD, "w-40")}
          value={code}
          onChange={(e) => setPicked(e.target.value)}
        >
          <option value="">{t("check.none")}</option>
          {choices.map((c) => (
            <option key={c.code} value={c.code}>
              {c.code}
            </option>
          ))}
        </select>
      </div>
      <div aria-live="polite" className="mt-2 rounded-[16px] bg-admin-soft p-[18px]">
        {current && !current.check ? (
          <p className="text-sm font-semibold text-admin-warn-text">
            {t("check.failed")}{" "}
            <button type="button" className="underline" onClick={() => setAttempt((n) => n + 1)}>
              {t("retry")}
            </button>
          </p>
        ) : !check ? (
          <p className="text-sm text-admin-muted">{t("check.loading")}</p>
        ) : (
          <>
            <div className="flex items-end justify-between gap-2.5">
              <div>
                <p className="text-[12px] leading-tight text-admin-muted">{t("check.pays")}</p>
                <p className="text-[34px] leading-[1.2] font-bold tracking-[-0.02em]">
                  {formatCents(check.totalCents)}
                </p>
              </div>
              <p className="text-right text-[13px] font-bold text-[#166534]">
                {winner
                  ? t("check.wins", { name: t(`check.source.${winner.source}`) })
                  : t("check.fullPrice")}
              </p>
            </div>
            <ul className="mt-3.5 flex flex-col gap-[9px]">
              {check.lines.map((l) => {
                const text = l.applied ? "font-bold" : "text-admin-muted line-through";
                return (
                  <li
                    key={l.source}
                    className="grid grid-cols-[84px_minmax(0,1fr)_46px] items-center gap-2.5 text-[12px] leading-tight"
                  >
                    <span className={text}>{t(`check.source.${l.source}`)}</span>
                    <span
                      aria-hidden="true"
                      className="h-2 overflow-hidden rounded-full bg-[#e9e6e0]"
                    >
                      <span
                        className={cn("block h-full", l.applied ? "bg-[#15803d]" : "bg-[#a8a299]")}
                        // A full bar is 30% of the course price.
                        style={{
                          width: `${Math.min(100, (l.amountCents / (check.coursePriceCents * 0.3)) * 100)}%`,
                        }}
                      />
                    </span>
                    <span className={cn(text, "text-right tabular-nums")}>
                      −{usd(l.amountCents)}
                    </span>
                  </li>
                );
              })}
            </ul>
            {refused ? (
              <p className="mt-3.5 text-[12px] leading-normal font-semibold text-admin-warn-text">
                {t("check.refused", {
                  code: refused.code,
                  status: t(`inactive.${refused.status}`),
                })}
              </p>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
