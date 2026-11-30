"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  collection,
  onSnapshot,
  query,
  where,
  type Timestamp,
} from "firebase/firestore";
import {
  Disc3,
  Link2,
  LockKeyhole,
  Plus,
  Trash2,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { getDb } from "@/lib/firebase-client";
import { useAuth } from "@/lib/auth-context";
import { apiDelete, apiPost, errorMessage } from "@/lib/api";
import { roomUrl } from "@/lib/room-link";
import type { RoomStatus } from "@/lib/types";
import { AppShell } from "@/components/AppShell";
import { EmptyState, PageLoader, SignInButton } from "@/components/States";
import { StatusChip } from "@/components/StatusChip";
import { Button, IconButton } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { TextField } from "@/components/ui/text-field";

type RoomRow = {
  id: string;
  name: string;
  status: RoomStatus;
  createdAt: number;
};

const dateFmt = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
  year: "numeric",
});

export default function HostPage() {
  const { user, loading, isHost, hostReason } = useAuth();

  let body: React.ReactNode;
  if (loading || (user && isHost === null)) {
    body = <PageLoader />;
  } else if (!user) {
    body = (
      <EmptyState
        icon={UserRound}
        title="Sign in to host"
        action={<SignInButton />}
      >
        Sign in with the Google account that&apos;s listed as a host.
      </EmptyState>
    );
  } else if (!isHost) {
    body = (
      <EmptyState icon={LockKeyhole} title="Hosts only">
        <p>Your account can join rooms but not create them.</p>
        {hostReason && (
          <p className="mt-3 rounded-sm bg-surface-container-highest px-3 py-2 text-left body-small text-on-surface">
            {hostReason}
          </p>
        )}
      </EmptyState>
    );
  } else {
    body = <HostRooms uid={user.uid} />;
  }

  return <AppShell title="My rooms">{body}</AppShell>;
}

function HostRooms({ uid }: { uid: string }) {
  const router = useRouter();
  const [rooms, setRooms] = useState<RoomRow[] | null>(null); // null = loading
  const [createOpen, setCreateOpen] = useState(false);
  const [toDelete, setToDelete] = useState<RoomRow | null>(null);

  // My rooms, live. (Single `where` → no composite index needed; sorted in the browser.)
  useEffect(() => {
    return onSnapshot(
      query(collection(getDb(), "rooms"), where("adminUid", "==", uid)),
      (snap) => {
        setRooms(
          snap.docs
            .map((d) => ({
              id: d.id,
              name: d.get("name") as string,
              status: d.get("status") as RoomStatus,
              createdAt:
                (d.get("createdAt") as Timestamp | null)?.toMillis() ??
                Date.now(),
            }))
            .sort((a, b) => b.createdAt - a.createdAt),
        );
      },
      (e) => {
        toast.error(`Couldn't load rooms: ${e.message}`);
        setRooms([]);
      },
    );
  }, [uid]);

  async function copyLink(id: string) {
    try {
      await navigator.clipboard.writeText(roomUrl(id));
      toast("Invite link copied");
    } catch {
      toast("Couldn't copy. Open the room and copy the link from there.");
    }
  }

  async function deleteRoom(room: RoomRow) {
    try {
      await apiDelete(`/api/rooms/${room.id}`);
      toast(`Deleted “${room.name}”`);
    } catch (e) {
      toast.error(errorMessage(e));
      throw e; // keep the dialog open
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-2 pb-28 pt-2 sm:px-4">
      {rooms === null ? (
        <RoomListSkeleton />
      ) : rooms.length === 0 ? (
        <EmptyState
          icon={Disc3}
          title="No rooms yet"
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus /> New room
            </Button>
          }
        >
          Create a room, then send the invite link to your friends.
        </EmptyState>
      ) : (
        <ul className="flex flex-col" aria-label="Your rooms">
          {rooms.map((r) => (
            <li key={r.id} className="flex items-center gap-1 rounded-md pr-1">
              <button
                type="button"
                onClick={() => router.push(`/room/${r.id}`)}
                className="state-layer flex min-w-0 flex-1 items-center gap-4 rounded-md px-3 py-3 text-left"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                  <Disc3 className="size-5" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="body-large truncate">{r.name}</p>
                  <div className="mt-0.5 flex items-center gap-2">
                    <StatusChip status={r.status} />
                    <span className="body-small text-on-surface-variant">
                      {dateFmt.format(r.createdAt)}
                    </span>
                  </div>
                </div>
              </button>
              <IconButton
                aria-label={`Copy invite link for ${r.name}`}
                title="Copy invite link"
                onClick={() => copyLink(r.id)}
              >
                <Link2 />
              </IconButton>
              <IconButton
                aria-label={`Delete ${r.name}`}
                title="Delete room"
                onClick={() => setToDelete(r)}
              >
                <Trash2 />
              </IconButton>
            </li>
          ))}
        </ul>
      )}

      {/* Extended FAB */}
      <button
        type="button"
        onClick={() => setCreateOpen(true)}
        className="state-layer fixed bottom-6 right-6 z-30 flex h-14 items-center gap-3 rounded-lg bg-primary-container pl-4 pr-5 label-large text-on-primary-container shadow-elevation-3 transition-shadow hover:shadow-elevation-3"
      >
        <Plus className="size-6" aria-hidden /> New room
      </button>

      <CreateRoomDialog open={createOpen} onOpenChange={setCreateOpen} />

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Delete room?"
        description={
          <>
            <strong className="text-on-surface">{toDelete?.name}</strong> and
            everyone&apos;s results will be removed. Anyone in the room right
            now will be sent out. This can&apos;t be undone.
          </>
        }
        confirmLabel="Delete"
        destructive
        onConfirm={() => toDelete && deleteRoom(toDelete)}
      />
    </div>
  );
}

function CreateRoomDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const router = useRouter();
  const [name, setName] = useState("Gift exchange");
  const [hostPlays, setHostPlays] = useState(true);
  const [creating, setCreating] = useState(false);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const { roomId } = await apiPost<{ roomId: string }>("/api/rooms", {
        name,
        hostPlays,
      });
      router.push(`/room/${roomId}`);
    } catch (err) {
      toast.error(errorMessage(err));
      setCreating(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !creating && onOpenChange(o)}>
      <DialogContent>
        <form onSubmit={create} className="flex flex-col gap-4">
          <DialogTitle>New room</DialogTitle>
          <DialogDescription>
            You&apos;ll get an invite link to share once it&apos;s created.
          </DialogDescription>
          <TextField
            label="Room name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            required
            autoFocus
            labelBg="bg-surface-container-high"
            supportingText={`${name.length}/60`}
          />
          <label className="state-layer -mx-2 flex cursor-pointer items-center gap-3 rounded-sm px-2 py-2 body-large">
            <input
              type="checkbox"
              className="size-[18px] accent-primary"
              checked={hostPlays}
              onChange={(e) => setHostPlays(e.target.checked)}
            />
            I&apos;m taking part too
          </label>
          <DialogActions>
            <Button
              type="button"
              variant="text"
              onClick={() => onOpenChange(false)}
              disabled={creating}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="text"
              disabled={creating || !name.trim()}
            >
              {creating ? "Creating…" : "Create"}
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RoomListSkeleton() {
  return (
    <ul className="flex flex-col" aria-busy aria-label="Loading rooms">
      {Array.from({ length: 4 }).map((_, i) => (
        <li key={i} className="flex items-center gap-4 px-3 py-3">
          <Skeleton className="size-10 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-4 w-1/3" />
          </div>
          <Skeleton className="size-8 rounded-full" />
        </li>
      ))}
    </ul>
  );
}
