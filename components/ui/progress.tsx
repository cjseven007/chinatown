import { cn } from "@/lib/utils";

/** Material 3 indeterminate circular progress indicator. */
function CircularProgress({ className, label = "Loading" }: { className?: string; label?: string }) {
  return (
    <svg
      role="progressbar"
      aria-label={label}
      viewBox="0 0 48 48"
      className={cn("size-12 animate-spin text-primary [animation-duration:1.4s]", className)}
    >
      <circle
        cx="24"
        cy="24"
        r="20"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray="90 126"
      />
    </svg>
  );
}

/** Material 3 determinate linear progress indicator. */
function LinearProgress({ value, className, label }: { value: number; className?: string; label: string }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={cn("flex h-1 w-full gap-1", className)}
    >
      <div className="h-full rounded-full bg-primary transition-[width] duration-500 ease-standard" style={{ width: `${pct}%` }} />
      <div className="h-full flex-1 rounded-full bg-secondary-container" />
    </div>
  );
}

export { CircularProgress, LinearProgress };
