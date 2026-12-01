"use client";

import { cn } from "@/lib/utils";

/** Material 3 primary tabs (fixed). Keyboard: arrow keys move between tabs. */
export function Tabs<T extends string>({
  value,
  onChange,
  tabs,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  tabs: { value: T; label: string; badge?: number }[];
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn("flex border-b border-surface-container-highest", className)}
      onKeyDown={(e) => {
        const i = tabs.findIndex((t) => t.value === value);
        if (e.key === "ArrowRight") onChange(tabs[(i + 1) % tabs.length].value);
        if (e.key === "ArrowLeft") onChange(tabs[(i - 1 + tabs.length) % tabs.length].value);
      }}
    >
      {tabs.map((t) => {
        const active = t.value === value;
        return (
          <button
            key={t.value}
            type="button"
            role="tab"
            id={`tab-${t.value}`}
            aria-selected={active}
            aria-controls={`panel-${t.value}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.value)}
            className={cn(
              "state-layer relative flex h-12 flex-1 items-center justify-center gap-2 title-small transition-colors",
              active ? "text-primary" : "text-on-surface-variant",
            )}
          >
            <span className="relative flex h-full items-center gap-1.5">
              {t.label}
              {!!t.badge && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 label-small text-on-error">
                  {t.badge}
                </span>
              )}
              {active && <span className="absolute inset-x-0 bottom-0 h-[3px] rounded-t-full bg-primary" aria-hidden />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
