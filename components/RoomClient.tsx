"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useAuth } from "@/lib/use-auth";
import { useRoom } from "@/lib/use-room";
import { apiPost, errorMessage } from "@/lib/api";
import { Header } from "@/components/Header";
import { Lobby } from "@/components/Lobby";
import { SpinView } from "@/components/SpinView";
import { SpinProgress } from "@/components/SpinProgress";
import { HostPanel } from "@/components/HostPanel";
import { Board } from "@/components/Board";
import { Button } from "@/components/ui/button";

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">{children}</div>;
}

export function RoomClient() {
  const { id } = useParams<{ id: string }>();
  const { user, loading: authLoading, signIn, signOut } = useAuth();
  const { room, participants, loading, error } = useRoom(user ? id : null);
  const [holding, setHolding] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const autoJoinTried = useRef<string | null>(null);

  const isHost = !!user && room?.adminUid === user.uid;
  const me = user ? participants.find((p) => p.uid === user.uid) : undefined;

  // Auto-join once when a guest opens the invite link. (The host is added at room creation
  // if they chose to play; otherwise they use "Join as a player".) If they later leave,
  // they get a manual "Join" button instead of being pulled back in.
  useEffect(() => {
    if (!user || !room || loading || isHost || me) return;
    if (room.status !== "lobby" || room.locked) return;
    if (autoJoinTried.current === user.uid) return;
    autoJoinTried.current = user.uid;
    apiPost(`/api/rooms/${id}/join`).catch((e) => setJoinError(errorMessage(e)));
  }, [user, room, loading, isHost, me, id]);

  let body: React.ReactNode;

  if (authLoading) {
    body = <Centered>Loading…</Centered>;
  } else if (!user) {
    body = (
      <Centered>
        <p className="text-5xl">🏮🎁🏮</p>
        <h1 className="text-2xl font-bold">You&apos;re invited to a gift exchange!</h1>
        <p className="text-muted-foreground">Sign in with Google to join the lobby.</p>
        <Button size="lg" onClick={() => signIn().catch(() => {})}>
          Sign in with Google
        </Button>
      </Centered>
    );
  } else if (error) {
    body = <Centered>Couldn&apos;t load the room: {error}</Centered>;
  } else if (loading) {
    body = <Centered>Loading room…</Centered>;
  } else if (!room) {
    body = <Centered>This room doesn&apos;t exist. Check the link with your host.</Centered>;
  } else if (room.status === "lobby") {
    body = <Lobby roomId={id} room={room} participants={participants} userUid={user.uid} isHost={isHost} joinError={joinError} />;
  } else if (room.status === "done" && !holding) {
    // Only reachable when EVERYONE has spun and everyone has been picked (enforced on the server).
    body = (
      <div className="flex flex-col gap-4 p-4">
        <Board participants={participants} meUid={user.uid} roomName={room.name} />
        {isHost && <HostPanel roomId={id} />}
      </div>
    );
  } else if (me) {
    // Spinning (or done, but I'm still looking at my own wheel result).
    body = (
      <div className="flex flex-col gap-2 pb-6">
        <SpinView roomId={id} participants={participants} me={me} roomDone={room.status === "done"} onHoldChange={setHolding} />
        {isHost && <HostPanel roomId={id} />}
      </div>
    );
  } else if (isHost) {
    // Host who isn't playing: watch progress.
    body = (
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-4 p-4">
        <h1 className="text-xl font-semibold">Waiting for everyone to spin…</h1>
        <SpinProgress participants={participants} />
        <HostPanel roomId={id} />
      </div>
    );
  } else {
    // Opened the link after the host already started.
    body = <Centered>This room has already started, so you can&apos;t join now.</Centered>;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header user={user} onSignOut={() => void signOut()} />
      <main className="flex flex-1 flex-col">{body}</main>
    </div>
  );
}
