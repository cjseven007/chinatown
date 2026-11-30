"use client";

import type { Participant } from "@/lib/types";
import { Avatar } from "@/components/Avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/** Who has spun so far (doesn't reveal WHO they got). */
export function SpinProgress({ participants, meUid }: { participants: Participant[]; meUid?: string }) {
  const spun = participants.filter((p) => p.receiverUid).length;
  return (
    <Card className="w-full md:w-72">
      <CardHeader>
        <CardTitle className="text-base">
          Spun {spun}/{participants.length}
        </CardTitle>
        <div className="bg-muted h-2 w-full overflow-hidden rounded-full">
          <div
            className="bg-primary h-full transition-all duration-500"
            style={{ width: `${participants.length ? (spun / participants.length) * 100 : 0}%` }}
          />
        </div>
      </CardHeader>
      <CardContent>
        <ul className="space-y-2">
          {participants.map((p) => (
            <li key={p.uid} className="flex items-center gap-3 text-sm">
              <Avatar name={p.displayName} src={p.photoURL} className="size-7" />
              <span className={`flex-1 truncate ${p.uid === meUid ? "font-semibold" : ""}`}>
                {p.displayName}
                {p.uid === meUid && " (you)"}
              </span>
              <span aria-label={p.receiverUid ? "has spun" : "not yet"}>{p.receiverUid ? "✅" : "⏳"}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
