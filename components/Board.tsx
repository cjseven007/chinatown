"use client";

import { ArrowRight, Gift } from "lucide-react";
import type { Participant } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/Avatar";

export function Board({ participants, meUid }: { participants: Participant[]; meUid: string }) {
  const byUid = new Map(participants.map((p) => [p.uid, p]));
  const me = byUid.get(meUid);
  const myReceiver = me?.receiverUid ? byUid.get(me.receiverUid) : undefined;
  const everyoneMatched = participants.every((p) => p.receiverUid && p.giverUid);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      {myReceiver && (
        <div className="flex items-center gap-4 rounded-lg bg-tertiary-container p-4 text-on-tertiary-container">
          <Gift className="size-6 shrink-0" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="body-medium">You&apos;re buying a gift for</p>
            <p className="headline-small truncate">{myReceiver.displayName}</p>
          </div>
          <Avatar name={myReceiver.displayName} src={myReceiver.photoURL} className="size-12" />
        </div>
      )}

      <section aria-labelledby="results-heading" className="flex flex-col gap-2">
        <div className="px-2">
          <h2 id="results-heading" className="title-large">
            Results
          </h2>
          <p className="body-medium text-on-surface-variant">
            {everyoneMatched
              ? `All ${participants.length} people have spun, and everyone has someone buying for them.`
              : "Some matches are missing. Ask the host to reset the room."}
          </p>
        </div>
        <ul className="flex flex-col">
          {participants.map((p) => {
            const receiver = p.receiverUid ? byUid.get(p.receiverUid) : undefined;
            return (
              <li
                key={p.uid}
                className={cn(
                  "grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-md px-2 py-3",
                  p.uid === meUid && "bg-secondary-container text-on-secondary-container",
                )}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={p.displayName} src={p.photoURL} className="size-8 label-medium" />
                  <span className="body-large truncate">{p.displayName}</span>
                </div>
                <ArrowRight className="size-5 text-on-surface-variant" aria-label="gives to" />
                <div className="flex min-w-0 items-center justify-end gap-3">
                  <span className="body-large truncate text-right">{receiver?.displayName ?? "—"}</span>
                  {receiver && <Avatar name={receiver.displayName} src={receiver.photoURL} className="size-8 label-medium" />}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
