"use client";

import { SlidersHorizontalIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

// Below lg the same filter form opens in a sheet (children is the server-rendered form).
export function FilterSheet({ children }: { children: ReactNode }) {
  const t = useTranslations("Catalog");
  // The form navigates on the client (next/form), so nothing reloads: close the sheet on Apply.
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="secondary" className="lg:hidden">
          <SlidersHorizontalIcon data-icon="inline-start" />
          {t("filters")}
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="w-full gap-0 overflow-y-auto bg-background sm:max-w-sm"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <SheetTitle className="text-lg font-bold">{t("filters")}</SheetTitle>
          <SheetDescription className="sr-only">{t("filtersDescription")}</SheetDescription>
          <SheetClose asChild>
            <Button variant="ghost" size="icon" aria-label={t("closeFilters")}>
              <XIcon className="size-6" />
            </Button>
          </SheetClose>
        </div>
        <div className="px-5 py-5" onSubmit={() => setOpen(false)}>
          {children}
        </div>
      </SheetContent>
    </Sheet>
  );
}
