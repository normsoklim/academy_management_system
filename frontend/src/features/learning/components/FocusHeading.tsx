"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** An h1 that takes the focus when it replaces what the student was using, so it is read out. */
export function FocusHeading({
  focus,
  className,
  children,
}: {
  focus: boolean;
  className: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focus) ref.current?.focus({ preventScroll: true });
  }, [focus]);
  return (
    <h1 ref={ref} tabIndex={-1} className={`outline-none ${className}`}>
      {children}
    </h1>
  );
}
