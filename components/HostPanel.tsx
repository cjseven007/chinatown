"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { apiPost, errorMessage } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

/** Host-only controls shown during spinning / on the board. */
export function HostPanel({ roomId }: { roomId: string }) {
  const [open, setOpen] = useState(false);

  async function reset() {
    try {
      await apiPost(`/api/rooms/${roomId}/reset`);
      toast("Room reset. Everyone is back in the lobby.");
    } catch (e) {
      toast.error(errorMessage(e));
      throw e;
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-3 rounded-md border border-outline-variant px-4 py-2">
      <span className="title-small text-on-surface-variant">Host controls</span>
      <Button variant="text" onClick={() => setOpen(true)}>
        <RotateCcw /> Reset room
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Reset this room?"
        description="Everyone's results are wiped and the room goes back to the lobby. The player list stays the same."
        confirmLabel="Reset"
        destructive
        onConfirm={reset}
      />
    </div>
  );
}
