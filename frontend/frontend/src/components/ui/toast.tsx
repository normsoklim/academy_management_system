"use client";

import { AlertTriangleIcon, CheckCircle2Icon, InfoIcon, XIcon } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils";

export type ToastTone = "info" | "success" | "error";

export type ToastInput = {
  title: string;
  description?: string;
  tone?: ToastTone;
  /** Auto-dismiss delay in ms. Pass 0 to keep the toast until dismissed. */
  duration?: number;
};

type ToastItem = {
  id: number;
  title: string;
  description?: string;
  tone: ToastTone;
};

type ToastContextValue = {
  toast: (input: ToastInput) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside <ToastProvider>");
  return context;
}

const TONE: Record<
  ToastTone,
  { box: string; icon: string; Icon: typeof InfoIcon }
> = {
  info: { box: "border-border bg-card", icon: "text-brand-deep", Icon: InfoIcon },
  success: {
    box: "border-status-open/30 bg-status-open-soft",
    icon: "text-status-open",
    Icon: CheckCircle2Icon,
  },
  error: {
    box: "border-destructive/40 bg-destructive/10",
    icon: "text-destructive",
    Icon: AlertTriangleIcon,
  },
};

export function Toast({
  title,
  description,
  tone = "info",
  onDismiss,
  dismissLabel = "Dismiss",
}: {
  title: string;
  description?: string;
  tone?: ToastTone;
  onDismiss?: () => void;
  dismissLabel?: string;
}) {
  const { box, icon, Icon } = TONE[tone];
  const urgent = tone === "error";
  return (
    <div
      role={urgent ? "alert" : "status"}
      aria-live={urgent ? "assertive" : "polite"}
      data-slot="toast"
      className={cn(
        "flex w-full max-w-sm items-start gap-3 rounded-2xl border p-4 shadow-[0_20px_40px_-20px_rgb(37_36_34/0.35)]",
        box,
      )}
    >
      <Icon className={cn("mt-0.5 size-5 shrink-0", icon)} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">{title}</p>
        {description && (
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
        )}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={dismissLabel}
          className="-m-1 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-foreground/5 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring"
        >
          <XIcon className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/** App-wide toast root: renders a polite live region and manages auto-dismiss. */
export function ToastProvider({
  children,
  dismissLabel,
}: {
  children: ReactNode;
  dismissLabel?: string;
}) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    (input: ToastInput) => {
      const id = nextId.current++;
      const item: ToastItem = {
        id,
        title: input.title,
        description: input.description,
        tone: input.tone ?? "info",
      };
      setItems((current) => [...current.slice(-2), item]);
      const duration = input.duration ?? 5000;
      if (duration > 0) window.setTimeout(() => dismiss(id), duration);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-label="Notifications"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-end gap-3 sm:left-auto"
      >
        {items.map((item) => (
          <div key={item.id} className="pointer-events-auto w-full sm:w-auto">
            <Toast
              title={item.title}
              description={item.description}
              tone={item.tone}
              onDismiss={() => dismiss(item.id)}
              dismissLabel={dismissLabel}
            />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
