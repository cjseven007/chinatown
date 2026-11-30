import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * Material 3 common buttons: filled, tonal, outlined, text, elevated (+ error for destructive).
 * Full-rounded, 40dp tall, label-large text, state layer for hover/focus/press.
 */
const buttonVariants = cva(
  "state-layer inline-flex shrink-0 cursor-pointer select-none items-center justify-center gap-2 rounded-full label-large whitespace-nowrap transition-[box-shadow,background-color,color] duration-200 ease-standard disabled:pointer-events-none disabled:cursor-default [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[18px]",
  {
    variants: {
      variant: {
        filled:
          "bg-primary text-on-primary hover:shadow-elevation-1 disabled:bg-on-surface/12 disabled:text-on-surface/38",
        tonal:
          "bg-secondary-container text-on-secondary-container hover:shadow-elevation-1 disabled:bg-on-surface/12 disabled:text-on-surface/38",
        outlined:
          "border border-outline text-primary disabled:border-on-surface/12 disabled:text-on-surface/38",
        text: "text-primary disabled:text-on-surface/38",
        elevated:
          "bg-surface-container-low text-primary shadow-elevation-1 hover:shadow-elevation-2 disabled:bg-on-surface/12 disabled:text-on-surface/38 disabled:shadow-none",
        error: "bg-error text-on-error hover:shadow-elevation-1 disabled:bg-on-surface/12 disabled:text-on-surface/38",
        errorText: "text-error disabled:text-on-surface/38",
      },
      size: {
        sm: "h-8 px-3",
        default: "h-10 px-6 has-[>svg]:pl-4",
        lg: "h-14 px-8 title-medium has-[>svg]:pl-6 [&_svg:not([class*='size-'])]:size-6",
      },
    },
    defaultVariants: { variant: "filled", size: "default" },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

/** Material 3 icon button (40dp, 24dp icon). Always pass an aria-label. */
const iconButtonVariants = cva(
  "state-layer inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors duration-200 ease-standard disabled:pointer-events-none disabled:text-on-surface/38 [&_svg]:size-6 [&_svg]:pointer-events-none",
  {
    variants: {
      variant: {
        standard: "text-on-surface-variant",
        filled: "bg-primary text-on-primary disabled:bg-on-surface/12",
        tonal: "bg-secondary-container text-on-secondary-container disabled:bg-on-surface/12",
        outlined: "border border-outline text-on-surface-variant",
      },
    },
    defaultVariants: { variant: "standard" },
  },
);

function IconButton({
  className,
  variant,
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof iconButtonVariants> & { "aria-label": string }) {
  return <button type="button" className={cn(iconButtonVariants({ variant, className }))} {...props} />;
}

export { Button, buttonVariants, IconButton };
