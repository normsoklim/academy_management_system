import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { Slot } from "radix-ui";

// Brand variants follow the prototype: pill buttons, bold labels, red primary with a soft glow.
const buttonVariants = cva(
  "group/button inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full border border-transparent bg-clip-padding font-semibold whitespace-nowrap transition-all outline-none select-none focus-visible:ring-3 focus-visible:ring-ring active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[0_10px_24px_-10px_rgb(233_61_54/0.8)] hover:bg-brand-deep focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        outline:
          "border-foreground/15 bg-transparent text-foreground hover:border-foreground/30 hover:bg-foreground/5 aria-expanded:bg-foreground/5",
        secondary:
          "border-border bg-card text-foreground shadow-xs hover:bg-secondary aria-expanded:bg-secondary",
        inverse:
          "border-white/40 bg-transparent text-white hover:border-white/70 hover:bg-white/10 focus-visible:ring-white/40",
        ghost: "text-foreground hover:bg-foreground/5 aria-expanded:bg-foreground/5",
        destructive:
          "bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:ring-destructive/20",
        cancel:
          "bg-primary text-primary-foreground hover:bg-brand-deep focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        link: "rounded-none px-0 text-foreground underline decoration-brand decoration-2 underline-offset-8 hover:decoration-foreground",
      },
      size: {
        default:
          "h-10 gap-2 px-5 text-sm has-data-[icon=inline-end]:pr-4 has-data-[icon=inline-start]:pl-4",
        xs: "h-7 gap-1 px-3 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 px-4 text-xs [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-12 gap-2 px-6 text-base has-data-[icon=inline-end]:pr-5 has-data-[icon=inline-start]:pl-5",
        icon: "size-10",
        "icon-xs": "size-7 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
