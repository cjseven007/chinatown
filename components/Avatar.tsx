"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

export function Avatar({ name, src, className }: { name: string; src: string | null; className?: string }) {
  const [broken, setBroken] = useState(false);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

  if (src && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- Google profile photos; next/image would need remotePatterns
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer" // Google photos often refuse requests that send a referrer
        onError={() => setBroken(true)}
        className={cn("size-10 shrink-0 rounded-full object-cover ring-2 ring-white", className)}
      />
    );
  }
  return (
    <div
      aria-label={name}
      className={cn(
        "bg-secondary text-secondary-foreground flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold ring-2 ring-white",
        className,
      )}
    >
      {initials || "?"}
    </div>
  );
}
