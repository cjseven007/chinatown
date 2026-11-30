"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

type TextFieldProps = Omit<React.ComponentProps<"input">, "placeholder"> & {
  label: string;
  supportingText?: string;
  /** Background behind the floating label; must match the surface the field sits on. */
  labelBg?: string;
};

/** Material 3 outlined text field with a floating label. */
function TextField({ label, supportingText, labelBg = "bg-surface", className, id, ...props }: TextFieldProps) {
  const autoId = React.useId();
  const inputId = id ?? autoId;
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <div className="relative">
        <input
          id={inputId}
          placeholder=" "
          className="peer h-14 w-full rounded-xs border border-outline bg-transparent px-4 body-large text-on-surface caret-primary outline-none transition-colors hover:border-on-surface focus:border-2 focus:border-primary focus:px-[15px] focus-visible:outline-none"
          aria-describedby={supportingText ? `${inputId}-help` : undefined}
          {...props}
        />
        <label
          htmlFor={inputId}
          className={cn(
            "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 px-1 body-large text-on-surface-variant transition-all duration-150 ease-standard",
            "peer-focus:top-0 peer-focus:body-small peer-focus:text-primary",
            "peer-[:not(:placeholder-shown)]:top-0 peer-[:not(:placeholder-shown)]:body-small",
            labelBg,
          )}
        >
          {label}
        </label>
      </div>
      {supportingText && (
        <p id={`${inputId}-help`} className="px-4 body-small text-on-surface-variant">
          {supportingText}
        </p>
      )}
    </div>
  );
}

export { TextField };
