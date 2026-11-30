import type { RoomStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const STYLES: Record<RoomStatus, { label: string; className: string }> = {
  lobby: { label: "In lobby", className: "bg-tertiary-container text-on-tertiary-container" },
  spinning: { label: "Spinning", className: "bg-primary-container text-on-primary-container" },
  done: { label: "Finished", className: "bg-secondary-container text-on-secondary-container" },
};

export function StatusChip({ status, className }: { status: RoomStatus; className?: string }) {
  const s = STYLES[status] ?? STYLES.lobby;
  return (
    <span className={cn("inline-flex h-6 items-center rounded-sm px-2 label-medium", s.className, className)}>{s.label}</span>
  );
}
