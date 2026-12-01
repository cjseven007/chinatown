"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CircleAlert, DoorClosed, SearchX, Timer, UserRound } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useRoom } from "@/lib/use-room";
import { apiPost, errorMessage } from "@/lib/api";
import { AppShell } from "@/components/AppShell";
import { EmptyState, SignInButton } from "@/components/States";
import { Lobby, LobbySkeleton } from "@/components/Lobby";
import { SpinView } from "@/components/SpinView";
import { SpinProgress } from "@/components/SpinProgress";
import { HostPanel } from "@/components/HostPanel";
import { Board } from "@/components/Board";
import { Button } from "@/components/ui/button";

const backToWheel = (
  <Button asChild variant="tonal">
    <Link href="/wheel">Back to gift exchange</Link>
  </Button>
);

export function RoomClient() {
  const { id } = useParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();
  const { room, participants, loading, error, deleted } = useRoom(user ? id : null);
  const [holding, setHolding] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const autoJoinTried = useRef<string | null>(null);

  const isHost = !!user && room?.adminUid === user.uid;
  const me = user ? participants.find((p) => p.uid === user.uid) : undefined;

  // Auto-join once when a guest opens the invite link. (The host is added at room creation
  // if they chose to take part; otherwise they use "Take part".) If they later leave,
  // they get a manual "Join" button instead of being pulled back in.
  useEffect(() => {
    if (!user || !room || loading || isHost || me) return;
    if (room.status !== "lobby" || room.locked) return;
    if (autoJoinTried.current === user.uid) return;
    autoJoinTried.current = user.uid;
    apiPost(`/api/rooms/${id}/join`).catch((e) => setJoinError(errorMessage(e)));
  }, [user, room, loading, isHost, me, id]);

  let body: React.ReactNode;

  if (authLoading || (user && loading)) {
    body = <LobbySkeleton />;
  } else if (!user) {
    body = (
      <EmptyState icon={UserRound} title="You're invited" action={<SignInButton />}>
        Sign in with Google to join this gift exchange.
      </EmptyState>
    );
  } else if (error) {
    body = (
      <EmptyState icon={CircleAlert} title="Couldn't load the exchange" action={backToWheel}>
        {error}
      </EmptyState>
    );
  } else if (!room) {
    body = deleted ? (
      <EmptyState icon={DoorClosed} title="This exchange was deleted" action={backToWheel}>
        The host removed this exchange.
      </EmptyState>
    ) : (
      <EmptyState icon={SearchX} title="Exchange not found" action={backToWheel}>
        Check the invite link with your host. It may have been deleted.
      </EmptyState>
    );
  } else if (room.status === "lobby") {
    body = <Lobby roomId={id} room={room} participants={participants} userUid={user.uid} isHost={isHost} joinError={joinError} />;
  } else if (room.status === "done" && !holding) {
    // Only reachable when EVERYONE has spun and everyone has been picked (enforced on the server).
    body = (
      <div className="flex flex-col gap-6 px-4 pb-12 pt-2">
        <Board participants={participants} meUid={user.uid} />
        {isHost && <HostPanel roomId={id} />}
      </div>
    );
  } else if (me) {
    // Spinning (or done, but I'm still looking at my own wheel result).
    body = (
      <div className="flex flex-col gap-4 pb-12">
        <SpinView roomId={id} participants={participants} me={me} roomDone={room.status === "done"} onHoldChange={setHolding} />
        {isHost && (
          <div className="px-4">
            <HostPanel roomId={id} />
          </div>
        )}
      </div>
    );
  } else if (isHost) {
    // Host who isn't taking part: watch progress.
    body = (
      <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 pb-12 pt-2">
        <div>
          <h2 className="headline-small">Spinning in progress</h2>
          <p className="body-medium text-on-surface-variant">Results appear when the last person spins.</p>
        </div>
        <SpinProgress participants={participants} />
        <HostPanel roomId={id} />
      </div>
    );
  } else {
    body = (
      <EmptyState icon={Timer} title="Already started" action={backToWheel}>
        This gift exchange started before you joined, so you can&apos;t take part.
      </EmptyState>
    );
  }

  return (
    <AppShell title={room?.name ?? "Gift exchange"} feature="gift" back={isHost ? "/wheel/host" : "/wheel"}>
      {body}
    </AppShell>
  );
}
