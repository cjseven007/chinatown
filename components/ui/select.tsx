"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Material 3 outlined select (native <select> underneath for accessibility and mobile pickers). */
export function Select({
  label,
  labelBg = "bg-surface",
  className,
  children,
  id,
  ...props
}: React.ComponentProps<"select"> & { label: string; labelBg?: string }) {
  const autoId = React.useId();
  const selectId = id ?? autoId;
  return (
    <div className={cn("relative", className)}>
      <select
        id={selectId}
        className="peer h-14 w-full cursor-pointer appearance-none rounded-xs border border-outline bg-transparent pl-4 pr-10 body-large text-on-surface outline-none transition-colors hover:border-on-surface focus:border-2 focus:border-primary focus:pl-[15px] focus-visible:outline-none"
        {...props}
      >
        {children}
      </select>
      <label
        htmlFor={selectId}
        className={cn(
          "pointer-events-none absolute left-3 top-0 -translate-y-1/2 px-1 body-small text-on-surface-variant peer-focus:text-primary",
          labelBg,
        )}
      >
        {label}
      </label>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-6 -translate-y-1/2 text-on-surface-variant" aria-hidden />
    </div>
  );
}
