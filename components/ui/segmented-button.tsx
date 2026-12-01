"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** Material 3 single-select segmented button. */
export function SegmentedButton<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={cn("flex h-10 w-full", className)}>
      {options.map((o, i) => {
        const selected = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(o.value)}
            className={cn(
              "state-layer flex flex-1 items-center justify-center gap-2 border border-outline px-3 label-large transition-colors",
              i === 0 ? "rounded-l-full" : "-ml-px",
              i === options.length - 1 && "rounded-r-full",
              selected ? "bg-secondary-container text-on-secondary-container" : "text-on-surface",
            )}
          >
            {selected && <Check className="size-[18px]" aria-hidden />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
