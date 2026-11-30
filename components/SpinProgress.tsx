"use client";

import { CircleCheck, Clock } from "lucide-react";
import type { Participant } from "@/lib/types";
import { Avatar } from "@/components/Avatar";
import { Card } from "@/components/ui/card";
import { LinearProgress } from "@/components/ui/progress";

/** Who has spun so far (doesn't reveal WHO they got). */
export function SpinProgress({ participants, meUid }: { participants: Participant[]; meUid?: string }) {
  const spun = participants.filter((p) => p.receiverUid).length;
  return (
    <Card variant="outlined" className="w-full gap-3 md:w-80">
      <div className="flex items-baseline justify-between">
        <h2 className="title-medium">Progress</h2>
        <span className="body-medium text-on-surface-variant">
          {spun} of {participants.length} spun
        </span>
      </div>
      <LinearProgress value={participants.length ? (spun / participants.length) * 100 : 0} label="Spin progress" />
      <ul className="-mx-2 flex flex-col">
        {participants.map((p) => (
          <li key={p.uid} className="flex items-center gap-3 rounded-sm px-2 py-2">
            <Avatar name={p.displayName} src={p.photoURL} className="size-8 label-medium" />
            <span className="body-medium min-w-0 flex-1 truncate">
              {p.displayName}
              {p.uid === meUid && <span className="text-on-surface-variant"> (you)</span>}
            </span>
            {p.receiverUid ? (
              <CircleCheck className="size-5 text-primary" aria-label="Has spun" />
            ) : (
              <Clock className="size-5 text-on-surface-variant" aria-label="Not yet" />
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
