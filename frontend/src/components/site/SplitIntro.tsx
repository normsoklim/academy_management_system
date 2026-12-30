import type { ReactNode } from "react";

// Two-column intro: eyebrow and title on the left, body text (and an optional link) on the right.
export function SplitIntro({
  id,
  eyebrow,
  title,
  text,
  action,
}: {
  id?: string;
  eyebrow: string;
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <section id={id} className="container-site grid gap-8 py-20 md:py-24 lg:grid-cols-2 lg:gap-16">
      <div>
        <p className="eyebrow text-brand-deep">{eyebrow}</p>
        <h2 className="mt-4 max-w-[16ch] text-subtitle md:text-[2.75rem]">{title}</h2>
      </div>
      <div>
        <p className="text-[1.05rem] leading-loose text-foreground/85">{text}</p>
        {action && <div className="mt-6">{action}</div>}
      </div>
    </section>
  );
}
