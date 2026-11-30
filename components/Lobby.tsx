"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Copy, Lock, LockOpen, Play, UserMinus } from "lucide-react";
import { apiPost, errorMessage } from "@/lib/api";
import type { Participant, Room } from "@/lib/types";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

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
  const me = participants.find((p) => p.uid === userUid);
  const inviteLink = typeof window !== "undefined" ? `${window.location.origin}/room/${roomId}` : "";

  async function run(action: string, path: string, body?: unknown, success?: string) {
    setBusy(action);
    try {
      await apiPost(path, body);
      if (success) toast.success(success);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(inviteLink);
      toast.success("Invite link copied!");
    } catch {
      toast.error("Couldn't copy. Select the link and copy it manually.");
    }
  }

  function start() {
    if (!confirm(`Start with ${participants.length} people? Nobody can join or leave after this.`)) return;
    void run("start", `/api/rooms/${roomId}/start`);
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4">
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">🏮 {room.name}</CardTitle>
          <CardDescription>
            {isHost ? "Share the link, then press Start when everyone is in." : "Waiting for the host to start the spin…"}
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          {isHost && (
            <div className="flex gap-2">
              <input
                readOnly
                value={inviteLink}
                onFocus={(e) => e.currentTarget.select()}
                className="bg-muted flex-1 truncate rounded-md border px-3 text-sm"
                aria-label="Invite link"
              />
              <Button variant="outline" onClick={copyLink}>
                <Copy /> Copy
              </Button>
            </div>
          )}

          {room.locked && (
            <p className="bg-secondary rounded-md px-3 py-2 text-center text-sm">🔒 The room is locked. Nobody new can join.</p>
          )}

          {/* Not in the player list (yet) */}
          {!me && !isHost && (
            <div className="flex flex-col items-center gap-2 text-center">
              {joinError && <p className="text-destructive text-sm">{joinError}</p>}
              {!room.locked && (
                <Button onClick={() => run("join", `/api/rooms/${roomId}/join`)} disabled={busy !== null}>
                  Join the room
                </Button>
              )}
            </div>
          )}
          {!me && isHost && (
            <div className="flex items-center justify-between gap-3 rounded-md border border-dashed p-3 text-sm">
              <span>You&apos;re hosting but not playing.</span>
              <Button size="sm" variant="secondary" onClick={() => run("join", `/api/rooms/${roomId}/join`)} disabled={busy !== null}>
                Join as a player
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Players ({participants.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {participants.length === 0 ? (
            <p className="text-muted-foreground text-sm">No one has joined yet.</p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {participants.map((p) => (
                <li key={p.uid} className="animate-in fade-in zoom-in-95 flex items-center gap-3 rounded-lg border p-2">
                  <Avatar name={p.displayName} src={p.photoURL} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{p.displayName}</p>
                    <p className="text-muted-foreground text-xs">
                      {p.uid === room.adminUid ? "👑 Host" : ""}
                      {p.uid === room.adminUid && p.uid === userUid ? " · " : ""}
                      {p.uid === userUid ? "You" : ""}
                    </p>
                  </div>
                  {isHost && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={p.uid === userUid ? "Leave the player list" : `Remove ${p.displayName}`}
                      title={p.uid === userUid ? "Leave the player list" : `Remove ${p.displayName}`}
                      disabled={busy !== null}
                      onClick={() =>
                        p.uid === userUid
                          ? run("leave", `/api/rooms/${roomId}/leave`)
                          : run("kick", `/api/rooms/${roomId}/kick`, { uid: p.uid }, `${p.displayName} removed`)
                      }
                    >
                      <UserMinus />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {me && !isHost && (
        <Button variant="ghost" className="self-center" onClick={() => run("leave", `/api/rooms/${roomId}/leave`)} disabled={busy !== null}>
          Leave room
        </Button>
      )}

      {isHost && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            variant="outline"
            className="flex-1"
            disabled={busy !== null}
            onClick={() => run("lock", `/api/rooms/${roomId}/lock`, { locked: !room.locked })}
          >
            {room.locked ? <LockOpen /> : <Lock />}
            {room.locked ? "Unlock room" : "Lock room"}
          </Button>
          <Button size="lg" className="flex-1" disabled={busy !== null || participants.length < 2} onClick={start}>
            <Play /> {participants.length < 2 ? "Need at least 2 players" : "Start spinning"}
          </Button>
        </div>
      )}
    </div>
  );
}
