import { useTranslations } from "next-intl";
import { useRef, useState, type ReactNode, type Ref } from "react";
import { flushSync } from "react-dom";

import { Button } from "@/components/admin/button";
import type { AdminInquiry } from "@/lib/api/client";
import { cn } from "@/lib/utils";

import { ADMIN_BTN_OUTLINE, ADMIN_BTN_RED } from "../components/AdminPage";
import { dueLabel, isOverdue, mailtoHref, replyDueAt, subjectOf } from "./rules";

const SAVED_ANSWERS = ["groupPrice", "dates", "payment"] as const;

export type Failure = "invalidStatus" | "forbidden" | "generic";

/** The reading card: facts, message and a reply that opens in the staff member's email app. */
export function InquiryDetail({
  ref,
  inquiry: i,
  now,
  when,
  draft,
  onDraft,
  saving,
  busy,
  failure,
  onToggleStatus,
}: {
  ref: Ref<HTMLElement>;
  inquiry: AdminInquiry;
  now: number;
  when: string;
  draft: string;
  onDraft: (text: string) => void;
  saving: boolean;
  /** Any inquiry is saving; one change runs at a time. */
  busy: boolean;
  failure: Failure | null;
  onToggleStatus: () => void;
}) {
  const t = useTranslations("Admin.inquiries");
  const [emptyFor, setEmptyFor] = useState<string | null>(null);
  const replyRef = useRef<HTMLTextAreaElement>(null);
  const empty = emptyFor === i.id && !draft.trim();
  const subject = subjectOf(i.message);
  const answer = (key: (typeof SAVED_ANSWERS)[number]) => t(`saved.${key}.text`, { name: i.name });

  // A saved answer replaces an empty box or another saved answer, never typed text.
  function insert(key: (typeof SAVED_ANSWERS)[number]) {
    const keep = draft.trim() && !SAVED_ANSWERS.some((k) => answer(k) === draft);
    onDraft(keep ? `${draft}\n\n${answer(key)}` : answer(key));
  }

  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-labelledby="inquiry-title"
      className="min-w-0 grow-[999] basis-[520px] scroll-mt-4 rounded-[20px] border border-admin-border bg-white px-6 py-[22px] outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20 max-sm:px-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-[1_1_320px] max-sm:basis-full">
          <p className="font-mono text-xs font-bold text-admin-muted">{i.id}</p>
          <h2 id="inquiry-title" className="mt-1.5 text-xl leading-[1.35] font-bold break-words">
            {subject}
          </h2>
        </div>
        <Button
          type="button"
          variant="outline"
          aria-disabled={busy}
          onClick={onToggleStatus}
          className={cn(
            "h-9 px-3.5 text-[13px] font-semibold aria-disabled:cursor-not-allowed aria-disabled:opacity-60",
            ADMIN_BTN_OUTLINE,
          )}
        >
          {saving ? t("saving") : i.status === "open" ? t("close") : t("reopen")}
        </Button>
      </div>

      {failure ? (
        <p role="alert" className="mt-3 text-[13px] font-semibold text-[#b91c1c]">
          {t(`errors.${failure}`)}
        </p>
      ) : null}
      {isOverdue(i, now) ? (
        <p className="mt-4 rounded-xl bg-admin-warn-bg px-4 py-3 text-[13px] font-semibold text-admin-warn-text">
          {t("overdueNote", { due: dueLabel(replyDueAt(i.createdAt)) })}
        </p>
      ) : null}

      <dl className="mt-[18px] grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-x-5 gap-y-3.5 rounded-[14px] bg-admin-soft px-[18px] py-4 text-[13px] xl:grid-cols-[1fr_1.5fr_1fr_1fr]">
        <Fact label={t("facts.from")}>{i.name}</Fact>
        <Fact label={t("facts.email")}>
          <a className="rounded-sm hover:underline" href={mailtoHref(i.email, "", "")}>
            {i.email}
          </a>
        </Fact>
        <Fact label={t("facts.phone")}>
          {i.phone ? (
            <a className="rounded-sm hover:underline" href={`tel:${i.phone}`}>
              {i.phone}
            </a>
          ) : (
            t("facts.none")
          )}
        </Fact>
        <Fact label={t("facts.topic")}>{t(`topics.${i.topic}`)}</Fact>
      </dl>

      <div className="mt-[22px] max-w-[620px]">
        <p className="text-xs text-admin-muted">
          {i.name} · {when}
        </p>
        <p
          lang={i.locale}
          className="mt-1.5 rounded-2xl rounded-bl-[4px] border border-admin-control px-[18px] py-3.5 text-sm leading-[1.65] break-words whitespace-pre-wrap"
        >
          {i.message}
        </p>
      </div>

      <div className="mt-[26px] border-t border-admin-border pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <label htmlFor="inquiry-reply" className="text-sm font-bold">
            {t("reply.label")}
          </label>
          <div role="group" aria-label={t("reply.saved")} className="flex flex-wrap gap-1.5">
            {SAVED_ANSWERS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => insert(key)}
                className="h-8 cursor-pointer rounded-full border border-admin-control bg-white px-3 text-xs font-semibold outline-none hover:bg-admin-soft focus-visible:ring-3 focus-visible:ring-admin-ink/20"
              >
                {t(`saved.${key}.label`)}
              </button>
            ))}
          </div>
        </div>
        <textarea
          ref={replyRef}
          id="inquiry-reply"
          value={draft}
          onChange={(e) => onDraft(e.target.value)}
          aria-invalid={empty}
          aria-describedby={empty ? "inquiry-reply-error" : undefined}
          placeholder={t("reply.placeholder")}
          className="mt-3 block min-h-[132px] w-full resize-y rounded-[14px] border border-admin-control bg-[#faf9f7] px-4 py-3.5 text-sm leading-[1.6] outline-none placeholder:text-[#746f67] focus-visible:ring-3 focus-visible:ring-admin-ink/20 aria-invalid:border-[#b91c1c]"
        />
        <div className="mt-3 flex justify-end">
          <Button asChild className={cn("h-11 px-[22px] text-[13px] font-bold", ADMIN_BTN_RED)}>
            <a
              href={mailtoHref(i.email, t("reply.subject", { subject, id: i.id }), draft.trim())}
              onClick={(e) => {
                if (draft.trim()) return;
                e.preventDefault();
                // Render the error first so focusing the box reads it.
                flushSync(() => setEmptyFor(i.id));
                replyRef.current?.focus();
              }}
            >
              {t("reply.open")}
            </a>
          </Button>
        </div>
        {empty ? (
          <p
            id="inquiry-reply-error"
            role="alert"
            className="mt-2.5 text-right text-xs font-semibold text-[#b91c1c]"
          >
            {t("reply.empty")}
          </p>
        ) : null}
      </div>
    </section>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-admin-muted">{label}</dt>
      <dd className="mt-[3px] font-semibold [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}
