"use client";

import { useState } from "react";
import { toast } from "sonner";
import { apiPost, errorMessage } from "@/lib/api";
import { Button } from "@/components/ui/button";

/** Host-only controls shown during spinning / on the board. */
export function HostPanel({ roomId }: { roomId: string }) {
  const [busy, setBusy] = useState(false);

  async function reset() {
    if (!confirm("Reset the room? Everyone's results are wiped and you go back to the lobby.")) return;
    setBusy(true);
    try {
      await apiPost(`/api/rooms/${roomId}/reset`);
      toast.success("Room reset. Back to the lobby.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border-primary/30 mx-auto flex w-full max-w-4xl items-center justify-between gap-3 rounded-xl border border-dashed p-3 text-sm">
      <span className="text-muted-foreground">👑 Host controls</span>
      <Button variant="outline" size="sm" onClick={reset} disabled={busy}>
        Reset room
      </Button>
    </div>
  );
}
