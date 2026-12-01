"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CircleAlert, DoorClosed, Plus, Receipt, UserRound } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiPost, errorMessage } from "@/lib/api";
import { formatMoney, netBalances } from "@/lib/split/math";
import { useSplitRoom } from "@/lib/split/hooks";
import type { Transaction } from "@/lib/split/types";
import { cn } from "@/lib/utils";
import { AppShell } from "@/components/AppShell";
import { EmptyState, SignInButton } from "@/components/States";
import { makeMemberLookup, type RoomCtx } from "@/components/split/room-context";
import { ExpensesTab } from "@/components/split/ExpensesTab";
import { ExpenseDetail } from "@/components/split/ExpenseDetail";
import { ExpenseEditor } from "@/components/split/ExpenseEditor";
import { BalancesTab } from "@/components/split/BalancesTab";
import { MembersTab } from "@/components/split/MembersTab";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs } from "@/components/ui/tabs";

type Tab = "expenses" | "balances" | "members";

const backHome = (
  <Button asChild variant="tonal">
    <Link href="/split">Back to your groups</Link>
  </Button>
);

export function SplitRoomClient() {
  const { id } = useParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const state = useSplitRoom(user ? id : null, attempt);

  let body: React.ReactNode;
  if (authLoading || (user && state.loading)) body = <SplitRoomSkeleton />;
  else if (!user)
    body = (
      <EmptyState icon={UserRound} title="Sign in to join" action={<SignInButton />}>
        Someone shared a Split the bill group with you. Sign in with Google to see it.
      </EmptyState>
    );
  else if (state.status === "no-access")
    body = state.lostAccess ? (
      <EmptyState icon={DoorClosed} title="No longer available" action={backHome}>
        This group was deleted, or you were removed from it.
      </EmptyState>
    ) : (
      <JoinScreen roomId={id} onJoined={() => setAttempt((a) => a + 1)} />
    );
  else if (state.status === "error" || !state.room)
    body = (
      <EmptyState icon={CircleAlert} title="Couldn't load the group" action={backHome}>
        {state.error ?? "Please try again."}
      </EmptyState>
    );
  else body = <RoomView key={id} roomId={id} me={user.uid} state={state} />;

  return (
    <AppShell title={state.room?.name ?? "Split the bill"} feature="split" back="/split">
      {body}
    </AppShell>
  );
}

export function RoomView({ roomId, me, state }: { roomId: string; me: string; state: ReturnType<typeof useSplitRoom> }) {
  const room = state.room!;
  const [tab, setTab] = useState<Tab>("expenses");
  const [openTxId, setOpenTxId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);

  const ctx: RoomCtx = useMemo(
    () => ({
      roomId,
      room,
      members: state.members,
      transactions: state.transactions,
      payments: state.payments,
      me,
      fmt: (n: number) => formatMoney(n, room.currency),
      member: makeMemberLookup(state.members),
    }),
    [roomId, room, state.members, state.transactions, state.payments, me],
  );

  const myNet = useMemo(() => netBalances(state.transactions, state.payments).get(me) ?? 0, [state.transactions, state.payments, me]);
  const total = state.transactions.reduce((a, t) => a + t.amount, 0);
  // Always show the live version of the open expense (it may be edited or settled meanwhile).
  const openTx = state.transactions.find((t) => t.id === openTxId) ?? null;

  function startAdd() {
    setEditing(null);
    setEditorOpen(true);
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col">
      <section className="grid grid-cols-2 gap-3 px-4 pb-4 pt-2">
        <div className="rounded-md bg-surface-container-low p-3">
          <p className="label-medium text-on-surface-variant">Total spent</p>
          <p className="title-large tabular-nums">{ctx.fmt(total)}</p>
        </div>
        <button
          type="button"
          onClick={() => setTab("balances")}
          className={cn(
            "state-layer rounded-md p-3 text-left",
            myNet > 0 && "bg-success-container text-on-success-container",
            myNet < 0 && "bg-error-container text-on-error-container",
            myNet === 0 && "bg-surface-container-low",
          )}
        >
          <p className="label-medium opacity-80">{myNet > 0 ? "You're owed" : myNet < 0 ? "You owe" : "Your balance"}</p>
          <p className="title-large tabular-nums">{myNet === 0 ? "All square" : ctx.fmt(Math.abs(myNet))}</p>
        </button>
      </section>

      <Tabs
        value={tab}
        onChange={setTab}
        className="sticky top-16 z-20 bg-surface"
        tabs={[
          { value: "expenses", label: "Expenses" },
          { value: "balances", label: "Balances" },
          { value: "members", label: `Members`, badge: Object.keys(room.pendingInvites ?? {}).length || undefined },
        ]}
      />

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="flex flex-1 flex-col">
        {tab === "expenses" && <ExpensesTab ctx={ctx} onOpen={(t) => setOpenTxId(t.id)} onAdd={startAdd} />}
        {tab === "balances" && <BalancesTab ctx={ctx} />}
        {tab === "members" && <MembersTab ctx={ctx} />}
      </div>

      {tab === "expenses" && (
        <button
          type="button"
          onClick={startAdd}
          className="state-layer fixed bottom-6 right-6 z-30 flex h-14 items-center gap-3 rounded-lg bg-primary-container pl-4 pr-5 label-large text-on-primary-container shadow-elevation-3"
        >
          <Plus className="size-6" aria-hidden /> Add expense
        </button>
      )}

      <ExpenseDetail
        ctx={ctx}
        tx={openTx}
        onOpenChange={(o) => !o && setOpenTxId(null)}
        onEdit={(t) => {
          setOpenTxId(null);
          setEditing(t);
          setEditorOpen(true);
        }}
      />
      <ExpenseEditor ctx={ctx} open={editorOpen} onOpenChange={setEditorOpen} editing={editing} />
    </div>
  );
}

function JoinScreen({ roomId, onJoined }: { roomId: string; onJoined: () => void }) {
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function join() {
    setJoining(true);
    setError(null);
    try {
      await apiPost(`/api/split/${roomId}/join`);
      onJoined();
    } catch (e) {
      setError(errorMessage(e));
      setJoining(false);
    }
  }

  return (
    <EmptyState
      icon={Receipt}
      title="Join this group?"
      action={
        <Button onClick={join} disabled={joining}>
          {joining ? "Joining…" : "Join group"}
        </Button>
      }
    >
      <p>You&apos;ll see the group&apos;s expenses and balances, and others can add you to their expenses.</p>
      {error && <p className="mt-3 text-error">{error}</p>}
    </EmptyState>
  );
}

export function SplitRoomSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col" aria-busy aria-label="Loading room">
      <div className="grid grid-cols-2 gap-3 px-4 pb-4 pt-2">
        <Skeleton className="h-[72px] rounded-md" />
        <Skeleton className="h-[72px] rounded-md" />
      </div>
      <Skeleton className="mx-4 h-12 rounded-none" />
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-3">
          <Skeleton className="size-10 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-4 w-1/3" />
          </div>
          <Skeleton className="h-5 w-16" />
        </div>
      ))}
    </div>
  );
}
