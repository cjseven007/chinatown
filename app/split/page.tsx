"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, Plus, Receipt, UserRound, Users } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { apiPost, errorMessage } from "@/lib/api";
import { useMyInvites, useMySplitRooms } from "@/lib/split/hooks";
import { AppShell } from "@/components/AppShell";
import { RoomSearch } from "@/components/RoomSearch";
import { EmptyState, PageLoader, SignInButton } from "@/components/States";
import { CreateSplitRoomDialog } from "@/components/split/CreateSplitRoomDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export default function SplitHome() {
  const { user, loading } = useAuth();
  const [createOpen, setCreateOpen] = useState(false);

  let body: React.ReactNode;
  if (loading) body = <PageLoader />;
  else if (!user)
    body = (
      <EmptyState icon={UserRound} title="Sign in to split bills" action={<SignInButton />}>
        Track shared costs for trips and get a clear summary of who owes whom.
      </EmptyState>
    );
  else body = <SplitHomeContent uid={user.uid} email={user.email} onCreate={() => setCreateOpen(true)} />;

  return (
    <AppShell title="Split the bill" feature="split">
      {body}
      {user && (
        <>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="state-layer fixed bottom-6 right-6 z-30 flex h-14 items-center gap-3 rounded-lg bg-primary-container pl-4 pr-5 label-large text-on-primary-container shadow-elevation-3"
          >
            <Plus className="size-6" aria-hidden /> New group
          </button>
          <CreateSplitRoomDialog open={createOpen} onOpenChange={setCreateOpen} />
        </>
      )}
    </AppShell>
  );
}

function SplitHomeContent({ uid, email, onCreate }: { uid: string; email: string | null; onCreate: () => void }) {
  const { rooms } = useMySplitRooms(uid);
  const invites = useMyInvites(email);
  const [busy, setBusy] = useState<string | null>(null);

  async function respond(inviteId: string, accept: boolean) {
    setBusy(inviteId);
    try {
      await apiPost("/api/split/invites/respond", { inviteId, accept });
      toast(accept ? "Joined the group" : "Invite declined");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 pb-28 pt-4 sm:px-6">
      <section className="flex flex-col gap-3">
        <div>
          <h2 className="headline-medium">Join a group</h2>
          <p className="body-medium text-on-surface-variant">Paste the link someone shared with you.</p>
        </div>
        <RoomSearch segment="split/r" />
      </section>

      {invites.length > 0 && (
        <section aria-labelledby="invites-heading" className="flex flex-col gap-2">
          <h3 id="invites-heading" className="title-small text-on-surface-variant">
            Invitations
          </h3>
          <ul className="flex flex-col gap-2">
            {invites.map((inv) => (
              <li key={inv.id} className="flex flex-col gap-3 rounded-md bg-tertiary-container p-4 text-on-tertiary-container sm:flex-row sm:items-center">
                <Mail className="size-6 shrink-0" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="title-medium truncate">{inv.roomName}</p>
                  <p className="body-medium opacity-80">{inv.invitedByName} invited you</p>
                </div>
                <div className="flex gap-2">
                  <Button variant="text" className="text-on-tertiary-container" disabled={busy === inv.id} onClick={() => respond(inv.id, false)}>
                    Decline
                  </Button>
                  <Button disabled={busy === inv.id} onClick={() => respond(inv.id, true)}>
                    Accept
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="rooms-heading" className="flex flex-col gap-1">
        <h3 id="rooms-heading" className="title-small px-2 text-on-surface-variant">
          Your groups
        </h3>
        {rooms === null ? (
          <ul aria-busy aria-label="Loading groups">
            {Array.from({ length: 3 }).map((_, i) => (
              <li key={i} className="flex items-center gap-4 px-2 py-3">
                <Skeleton className="size-10 rounded-full" />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-5 w-1/2" />
                  <Skeleton className="h-4 w-1/4" />
                </div>
              </li>
            ))}
          </ul>
        ) : rooms.length === 0 ? (
          <EmptyState icon={Receipt} title="No groups yet" action={<Button onClick={onCreate}><Plus /> New group</Button>}>
            Create one for your next trip, then share the link with everyone.
          </EmptyState>
        ) : (
          <ul className="flex flex-col">
            {rooms.map((r) => (
              <li key={r.id}>
                <Link href={`/split/r/${r.id}`} className="state-layer flex items-center gap-4 rounded-md px-2 py-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
                    <Receipt className="size-5" aria-hidden />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="body-large truncate">{r.name}</p>
                    <p className="body-medium flex items-center gap-1 text-on-surface-variant">
                      <Users className="size-4" aria-hidden /> {r.memberCount} · {r.currency}
                      {r.ownerUid === uid && " · Owner"}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
