import { ArrowUpRightIcon } from "lucide-react";

import { Link } from "@/i18n/navigation";

type NextStepLink = { eyebrow: string; title: string; href: string };

// Closing call to action: "— YOUR NEXT STEP", title, text, and one or more link rows.
export function NextStep({
  eyebrow,
  title,
  text,
  links,
  uppercase = false,
}: {
  eyebrow: string;
  title: string;
  text: string;
  links: NextStepLink[];
  uppercase?: boolean;
}) {
  return (
    <section className="container-site pb-20 md:pb-28">
      <div className="grid items-center gap-10 border-t border-border pt-16 lg:grid-cols-[1fr_26rem] lg:gap-16">
        <div>
          <p className="eyebrow flex items-center gap-3 text-brand-deep">
            <span className="h-px w-7 bg-brand-deep" aria-hidden="true" />
            {eyebrow}
          </p>
          <h2 className={uppercase ? "mt-4 text-title uppercase" : "mt-4 max-w-[14ch] text-title"}>
            {title}
          </h2>
          <p className="mt-5 max-w-xl leading-relaxed text-muted-foreground">{text}</p>
        </div>
        <ul className="border-y border-border">
          {links.map((link) => (
            <li key={link.href + link.title} className="border-border not-last:border-b">
              <Link
                href={link.href}
                className="group flex items-center justify-between py-6 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
              >
                <span>
                  <span className="block text-[0.65rem] tracking-[0.14em] text-muted-foreground uppercase">
                    {link.eyebrow}
                  </span>
                  <span className="mt-1 block text-xl font-semibold">{link.title}</span>
                </span>
                <ArrowUpRightIcon
                  className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
