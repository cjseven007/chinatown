"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Copy, Lock, LockOpen, LogOut, Play, Share2, UserMinus, UserPlus } from "lucide-react";
import { apiPost, errorMessage } from "@/lib/api";
import { roomUrl } from "@/lib/room-link";
import type { Participant, Room } from "@/lib/types";
import { Avatar } from "@/components/Avatar";
import { Button, IconButton } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";

type Props = {
  roomId: string;
  room: Room;
  participants: Participant[];
  userUid: string;
  isHost: boolean;
  joinError: string | null;
};

export function Lobby({ roomId, room, participants, userUid, isHost, joinError }: Props) {
  const [busy, setBusy] = useState<string | null>(null); // which action is running
  const [confirmStart, setConfirmStart] = useState(false);
  const me = participants.find((p) => p.uid === userUid);
  const inviteLink = roomUrl(roomId);
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  async function run(action: string, path: string, body?: unknown, success?: string) {
    setBusy(action);
    try {
      await apiPost(path, body);
      if (success) toast(success);
    } catch (e) {
      toast.error(errorMessage(e));
      throw e;
    } finally {
      setBusy(null);
    }
  }
  const fire = (...args: Parameters<typeof run>) => void run(...args).catch(() => {});

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(inviteLink);
      toast("Invite link copied");
    } catch {
      toast("Couldn't copy. Select the link and copy it manually.");
    }
  }

  async function shareLink() {
    try {
      await navigator.share({ title: room.name, text: `Join our gift exchange: ${room.name}`, url: inviteLink });
    } catch {
      /* user closed the share sheet */
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pb-32 pt-2">
      <section className="flex flex-col gap-1">
        {/* The exchange's name is already in the top app bar. */}
        <p className="body-large text-on-surface-variant">
          {isHost ? "Share the invite link, then start once everyone has joined." : "Waiting for the host to start."}
        </p>
        {room.locked && (
          <p className="mt-2 inline-flex items-center gap-2 self-start rounded-sm bg-surface-container-highest px-3 py-1.5 label-large text-on-surface-variant">
            <Lock className="size-4" aria-hidden /> Locked: nobody new can join
          </p>
        )}
      </section>

      {isHost && (
        <section aria-label="Invite link" className="flex flex-col gap-3 rounded-md bg-surface-container-high p-4">
          <p className="label-large text-on-surface-variant">Invite link</p>
          <input
            readOnly
            value={inviteLink}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full truncate bg-transparent body-large outline-none"
            aria-label="Invite link"
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="tonal" onClick={copyLink}>
              <Copy /> Copy link
            </Button>
            {canShare && (
              <Button variant="outlined" onClick={shareLink}>
                <Share2 /> Share
              </Button>
            )}
          </div>
        </section>
      )}

      {/* Not on the player list (yet) */}
      {!me && !isHost && (
        <section className="flex flex-col items-start gap-3 rounded-md border border-outline-variant p-4">
          <p className="body-medium">{joinError ?? "You're not on the player list."}</p>
          {!room.locked && (
            <Button onClick={() => fire("join", `/api/rooms/${roomId}/join`)} disabled={busy !== null}>
              <UserPlus /> Join exchange
            </Button>
          )}
        </section>
      )}
      {!me && isHost && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-outline-variant p-4">
          <p className="body-medium">You&apos;re hosting but not taking part.</p>
          <Button variant="tonal" onClick={() => fire("join", `/api/rooms/${roomId}/join`)} disabled={busy !== null}>
            <UserPlus /> Take part
          </Button>
        </section>
      )}

      <section aria-labelledby="players-heading" className="flex flex-col gap-1">
        <h3 id="players-heading" className="title-small px-2 text-on-surface-variant">
          Players · {participants.length}
        </h3>
        {participants.length === 0 ? (
          <p className="body-medium px-2 py-4 text-on-surface-variant">No one has joined yet.</p>
        ) : (
          <ul className="flex flex-col">
            {participants.map((p) => {
              const tags = [p.uid === room.adminUid && "Host", p.uid === userUid && "You"].filter(Boolean).join(" · ");
              return (
                <li
                  key={p.uid}
                  className="flex min-h-14 items-center gap-4 rounded-md px-2 py-2 animate-in fade-in slide-in-from-bottom-1 duration-300"
                >
                  <Avatar name={p.displayName} src={p.photoURL} />
                  <div className="min-w-0 flex-1">
                    <p className="body-large truncate">{p.displayName}</p>
                    {tags && <p className="body-medium text-on-surface-variant">{tags}</p>}
                  </div>
                  {isHost && (
                    <IconButton
                      aria-label={p.uid === userUid ? "Stop taking part" : `Remove ${p.displayName}`}
                      title={p.uid === userUid ? "Stop taking part" : `Remove ${p.displayName}`}
                      disabled={busy !== null}
                      onClick={() =>
                        p.uid === userUid
                          ? fire("leave", `/api/rooms/${roomId}/leave`)
                          : fire("kick", `/api/rooms/${roomId}/kick`, { uid: p.uid }, `Removed ${p.displayName}`)
                      }
                    >
                      <UserMinus />
                    </IconButton>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {me && !isHost && (
        <Button
          variant="text"
          className="self-start"
          onClick={() => fire("leave", `/api/rooms/${roomId}/leave`)}
          disabled={busy !== null}
        >
          <LogOut /> Leave exchange
        </Button>
      )}

      {/* Bottom app bar with the host's main actions */}
      {isHost && (
        <div className="fixed bottom-0 left-0 right-0 z-30 bg-surface-container px-4 py-3 shadow-elevation-2 lg:left-20">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-2">
            <Button
              variant="text"
              disabled={busy !== null}
              onClick={() => fire("lock", `/api/rooms/${roomId}/lock`, { locked: !room.locked })}
            >
              {room.locked ? <LockOpen /> : <Lock />}
              {room.locked ? "Unlock" : "Lock"}
            </Button>
            <Button disabled={busy !== null || participants.length < 2} onClick={() => setConfirmStart(true)}>
              <Play /> {participants.length < 2 ? "Need 2+ players" : "Start"}
            </Button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmStart}
        onOpenChange={setConfirmStart}
        title={`Start with ${participants.length} people?`}
        description="Nobody can join or leave after this. Everyone will be able to spin."
        confirmLabel="Start"
        onConfirm={() => run("start", `/api/rooms/${roomId}/start`)}
      />
    </div>
  );
}

/** Shown while the room loads. Same shape as the lobby so nothing jumps. */
export function LobbySkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pt-2" aria-busy aria-label="Loading exchange">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-5 w-1/2" />
      </div>
      <Skeleton className="h-32 w-full rounded-md" />
      <div className="flex flex-col gap-1">
        <Skeleton className="mx-2 mb-2 h-5 w-24" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-2 py-2">
            <Skeleton className="size-10 rounded-full" />
            <Skeleton className="h-5 w-40" />
          </div>
        ))}
      </div>
    </div>
  );
}
