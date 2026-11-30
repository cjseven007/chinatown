"use client";

import type { Participant } from "@/lib/types";
import { Avatar } from "@/components/Avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function Board({ participants, meUid, roomName }: { participants: Participant[]; meUid: string; roomName: string }) {
  const byUid = new Map(participants.map((p) => [p.uid, p]));
  const everyoneMatched = participants.every((p) => p.receiverUid && p.giverUid);

  return (
    <Card className="mx-auto w-full max-w-xl">
      <CardHeader className="text-center">
        <CardTitle className="text-2xl">🧧 {roomName} 🧧</CardTitle>
        <p className="text-muted-foreground text-sm">
          {everyoneMatched ? "Everyone has spun and everyone has a gift giver 🎉" : "Some matches are missing."}
        </p>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {participants.map((p) => {
            const receiver = p.receiverUid ? byUid.get(p.receiverUid) : undefined;
            return (
              <li
                key={p.uid}
                className={`grid grid-cols-[1fr_auto_1fr] items-center gap-3 py-3 ${p.uid === meUid ? "bg-secondary/50 -mx-3 rounded-lg px-3" : ""}`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <Avatar name={p.displayName} src={p.photoURL} className="size-8" />
                  <span className="truncate font-medium">{p.displayName}</span>
                </div>
                <span className="text-xl">🎁→</span>
                <div className="flex min-w-0 items-center justify-end gap-2">
                  <span className="truncate font-medium">{receiver?.displayName ?? "—"}</span>
                  {receiver && <Avatar name={receiver.displayName} src={receiver.photoURL} className="size-8" />}
                </div>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
