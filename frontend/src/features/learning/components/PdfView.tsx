"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { fetchFile, saveFile } from "@/lib/api/documents";
import { cn } from "@/lib/utils";

type Pdf = { blob: Blob; name: string | undefined; url: string };

/** Loads a file as a PDF blob: URL. The returned function revokes it, also when it is still loading. */
export function loadPdf(path: string, done: (pdf: Pdf) => void, failed: () => void) {
  let closed = false;
  let url: string | null = null;
  fetchFile(path).then(
    ({ blob, name }) => {
      if (closed) return;
      // The frame has our origin: never let the file's own type make it run as a page.
      const safe = new Blob([blob], { type: "application/pdf" });
      url = URL.createObjectURL(safe);
      done({ blob: safe, name, url });
    },
    () => {
      if (!closed) failed();
    },
  );
  return () => {
    closed = true;
    if (url) URL.revokeObjectURL(url);
  };
}

const subscribe = () => () => {};
// False on the server, and on the many phone browsers that cannot show a PDF in a frame.
const canView = () => navigator.pdfViewerEnabled !== false;

/** "View" for one PDF file of a lesson. Renders nothing where the browser has no PDF viewer. */
export function PdfView({
  path,
  fileId,
  title,
  className,
}: {
  path: string;
  fileId: string;
  title: string;
  className?: string;
}) {
  const t = useTranslations("Learn.lesson");
  if (!useSyncExternalStore(subscribe, canView, () => false)) return null;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={t("viewFile", { title })}
          className={cn(
            "min-h-11 shrink-0 rounded-2xl border border-lms-line bg-white px-4 text-[15px] font-semibold hover:border-lms-control",
            className,
          )}
        >
          {t("view")}
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-[701px]:p-4" closeLabel={t("closeView")}>
        <DialogHeader>
          <DialogTitle className="break-words">{title}</DialogTitle>
          <DialogDescription>{t("viewHint")}</DialogDescription>
        </DialogHeader>
        {/* Mounted only while the dialog is open, so closing revokes the URL. */}
        <Viewer path={path} fileId={fileId} title={title} />
      </DialogContent>
    </Dialog>
  );
}

function Viewer({ path, fileId, title }: { path: string; fileId: string; title: string }) {
  const t = useTranslations("Learn.lesson");
  const [pdf, setPdf] = useState<Pdf | "failed" | null>(null);
  useEffect(() => loadPdf(path, setPdf, () => setPdf("failed")), [path]);

  if (pdf === "failed")
    return (
      <p role="alert" className="text-[15px] font-semibold text-lms-red-deep">
        {t("viewFailed")}
      </p>
    );
  if (!pdf)
    return (
      <p role="status" className="text-[15px] text-lms-muted">
        {t("viewLoading")}
      </p>
    );
  return (
    <>
      <iframe
        src={pdf.url}
        title={t("viewFrame", { title })}
        className="h-[65dvh] w-full rounded-xl border border-lms-line"
      />
      <Button
        variant="outline"
        className="h-11 justify-self-start"
        onClick={() => saveFile(pdf.blob, pdf.name ?? fileId)}
      >
        {t("downloadPdf")}
      </Button>
    </>
  );
}
