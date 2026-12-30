import { AlertTriangleIcon, RefreshCwIcon } from "lucide-react";

import { Button } from "@/components/admin/button";
import { cn } from "@/lib/utils";

import { ADMIN_BTN_OUTLINE, ADMIN_PANEL } from "../components/AdminPage";

export function LoadError({
  title,
  text,
  retry,
  onRetry,
}: {
  title: string;
  text: string;
  retry: string;
  onRetry?: () => void;
}) {
  return (
    <div role="alert" className={cn(ADMIN_PANEL, "border-destructive/40 p-6")}>
      <div className="flex items-start gap-3">
        <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-5 text-destructive" />
        <div>
          <h2 className="text-lg font-bold">{title}</h2>
          <p className="mt-1 text-sm leading-relaxed text-admin-muted">{text}</p>
        </div>
      </div>
      {onRetry ? (
        <Button
          type="button"
          variant="outline"
          className={cn("mt-5", ADMIN_BTN_OUTLINE)}
          onClick={onRetry}
        >
          <RefreshCwIcon aria-hidden="true" />
          {retry}
        </Button>
      ) : null}
    </div>
  );
}
