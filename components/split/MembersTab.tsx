"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Copy,
  LogOut,
  Mail,
  Send,
  Share2,
  Trash2,
  UserMinus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { apiDelete, apiPost, errorMessage } from "@/lib/api";
import { isInvolved } from "@/lib/split/math";
import { splitRoomUrl } from "@/lib/room-link";
import type { RoomCtx } from "@/components/split/room-context";
import { Avatar } from "@/components/Avatar";
import { Button, IconButton } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TextField } from "@/components/ui/text-field";

export function MembersTab({ ctx }: { ctx: RoomCtx }) {
  const router = useRouter();
  const { room, members, transactions, payments, me, roomId } = ctx;
  const isOwner = room.ownerUid === me;
  const link = splitRoomUrl(roomId);
  const canShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<
    null | "leave" | "delete" | { remove: string }
  >(null);

  const involved = useMemo(
    () =>
      new Set(
        members
          .filter((m) => isInvolved(m.uid, transactions, payments))
          .map((m) => m.uid),
      ),
    [members, transactions, payments],
  );
  const pending = Object.entries(room.pendingInvites ?? {});

  async function call(
    key: string,
    fn: () => Promise<unknown>,
    success?: string,
  ) {
    setBusy(key);
    try {
      await fn();
      if (success) toast(success);
      return true;
    } catch (e) {
      toast.error(errorMessage(e));
      throw e;
    } finally {
      setBusy(null);
    }
  }

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    const target = email.trim().toLowerCase();
    if (!target) return;
    try {
      await call(
        "invite",
        () => apiPost(`/api/split/${roomId}/invites`, { email: target }),
        `Invite sent to ${target}`,
      );
      setEmail("");
    } catch {
      /* toast shown */
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast("Link copied");
    } catch {
      toast("Couldn't copy. Select the link and copy it manually.");
    }
  }

  return (
    <div className="flex flex-col gap-6 px-4 pb-12 pt-4">
      <section
        aria-label="Invite link"
        className="flex flex-col gap-3 rounded-md bg-surface-container-high p-4"
      >
        <p className="label-large text-on-surface-variant">
          Invite link · anyone with it can join
        </p>
        <input
          readOnly
          value={link}
          onFocus={(e) => e.currentTarget.select()}
          className="w-full truncate bg-transparent body-large outline-none"
          aria-label="Invite link"
        />
        <div className="flex flex-wrap gap-2">
          <Button variant="tonal" onClick={copy}>
            <Copy /> Copy link
          </Button>
          {canShare && (
            <Button
              variant="outlined"
              onClick={() =>
                navigator.share({ title: room.name, url: link }).catch(() => {})
              }
            >
              <Share2 /> Share
            </Button>
          )}
        </div>
      </section>

      <section aria-labelledby="invite-heading" className="flex flex-col gap-3">
        <h3 id="invite-heading" className="title-medium">
          Invite by email
        </h3>
        <form onSubmit={invite} className="flex items-start gap-2">
          <TextField
            label="Email address"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="off"
            className="flex-1"
            supportingText="They'll see the invite after signing in, and need to accept it."
          />
          <Button
            type="submit"
            className="mt-2"
            disabled={busy !== null || !email.trim()}
          >
            <Send /> Invite
          </Button>
        </form>
        {pending.length > 0 && (
          <ul className="-mx-2 flex flex-col">
            {pending.map(([addr, info]) => (
              <li
                key={addr}
                className="flex items-center gap-3 rounded-sm px-2 py-2"
              >
                <div className="flex size-8 items-center justify-center rounded-full bg-surface-container-highest text-on-surface-variant">
                  <Mail className="size-4" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="body-large truncate">{addr}</p>
                  <p className="body-small text-on-surface-variant">
                    Waiting for them to accept · invited by {info.invitedByName}
                  </p>
                </div>
                {(info.invitedBy === me || isOwner) && (
                  <IconButton
                    aria-label={`Cancel invite to ${addr}`}
                    title="Cancel invite"
                    disabled={busy !== null}
                    onClick={() =>
                      call(
                        addr,
                        () =>
                          apiPost(`/api/split/${roomId}/invites/cancel`, {
                            email: addr,
                          }),
                        "Invite cancelled",
                      ).catch(() => {})
                    }
                  >
                    <X />
                  </IconButton>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        aria-labelledby="members-heading"
        className="flex flex-col gap-1"
      >
        <h3 id="members-heading" className="title-medium">
          Members · {members.length}
        </h3>
        <ul className="-mx-2 flex flex-col">
          {members.map((m) => {
            const tags = [
              m.uid === room.ownerUid && "Owner",
              m.uid === me && "You",
            ]
              .filter(Boolean)
              .join(" · ");
            const blocked = involved.has(m.uid);
            return (
              <li
                key={m.uid}
                className="flex min-h-14 items-center gap-3 rounded-sm px-2 py-1"
              >
                <Avatar name={m.displayName} src={m.photoURL} />
                <div className="min-w-0 flex-1">
                  <p className="body-large truncate">{m.displayName}</p>
                  <p className="body-small truncate text-on-surface-variant">
                    {[tags, m.email].filter(Boolean).join(" · ")}
                  </p>
                </div>
                {isOwner && m.uid !== me && (
                  <IconButton
                    aria-label={
                      blocked
                        ? `${m.displayName} is part of an expense and can't be removed`
                        : `Remove ${m.displayName}`
                    }
                    title={
                      blocked
                        ? "Part of an expense or payment, so can't be removed"
                        : "Remove from room"
                    }
                    disabled={busy !== null || blocked}
                    onClick={() => setConfirm({ remove: m.uid })}
                  >
                    <UserMinus />
                  </IconButton>
                )}
              </li>
            );
          })}
        </ul>
        {isOwner && involved.size > 0 && (
          <p className="body-small px-2 text-on-surface-variant">
            People who are part of an expense or payment can&apos;t be removed.
          </p>
        )}
      </section>

      <section className="flex flex-col items-start gap-2 border-t border-outline-variant pt-4">
        {!isOwner && (
          <>
            <Button
              variant="text"
              onClick={() => setConfirm("leave")}
              disabled={involved.has(me)}
            >
              <LogOut /> Leave room
            </Button>
            {involved.has(me) && (
              <p className="body-small px-3 text-on-surface-variant">
                You can&apos;t leave while you&apos;re part of an expense or
                payment.
              </p>
            )}
          </>
        )}
        {isOwner && (
          <>
            <Button
              variant="errorText"
              onClick={() => setConfirm("delete")}
              disabled={transactions.length > 0}
            >
              <Trash2 /> Delete room
            </Button>
            {transactions.length > 0 && (
              <p className="body-small px-3 text-on-surface-variant">
                Rooms can only be deleted when they have no expenses. Delete all{" "}
                {transactions.length}{" "}
                {transactions.length === 1 ? "expense" : "expenses"} first (each
                can be deleted by whoever added it).
              </p>
            )}
          </>
        )}
      </section>

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={
          confirm === "leave"
            ? "Leave this room?"
            : confirm === "delete"
              ? "Delete this room?"
              : `Remove ${typeof confirm === "object" && confirm ? ctx.member(confirm.remove).displayName : ""}?`
        }
        description={
          confirm === "leave"
            ? "You'll need the link or a new invite to come back."
            : confirm === "delete"
              ? `“${room.name}” will be deleted for everyone, along with its members list and invites. This can't be undone.`
              : "They can rejoin with the link."
        }
        confirmLabel={
          confirm === "leave"
            ? "Leave"
            : confirm === "delete"
              ? "Delete"
              : "Remove"
        }
        destructive
        onConfirm={async () => {
          if (confirm === "leave") {
            await call(
              "leave",
              () => apiPost(`/api/split/${roomId}/leave`),
              "You left the room",
            );
            router.push("/split");
          } else if (confirm === "delete") {
            await call(
              "delete",
              () => apiDelete(`/api/split/${roomId}`),
              "Room deleted",
            );
            router.push("/split");
          } else if (confirm && typeof confirm === "object") {
            await call(
              "remove",
              () =>
                apiPost(`/api/split/${roomId}/remove`, { uid: confirm.remove }),
              "Removed",
            );
          }
        }}
      />
    </div>
  );
}
