"use client";

import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, query, where, type Timestamp } from "firebase/firestore";
import { getDb } from "@/lib/firebase-client";
import type { Payment, SplitInvite, SplitMember, SplitRoom, Transaction } from "@/lib/split/types";

const ms = (t: unknown) => (t as Timestamp | null | undefined)?.toMillis?.() ?? Date.now();

export type MySplitRoom = { id: string; name: string; currency: string; memberCount: number; ownerUid: string; createdAtMs: number };

/** Rooms I'm a member of, newest first. null = loading. */
export function useMySplitRooms(uid: string | null) {
  const [rooms, setRooms] = useState<MySplitRoom[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      query(collection(getDb(), "splitRooms"), where("memberUids", "array-contains", uid)),
      (snap) =>
        setRooms(
          snap.docs
            .map((d) => ({
              id: d.id,
              name: d.get("name") as string,
              currency: d.get("currency") as string,
              ownerUid: d.get("ownerUid") as string,
              memberCount: ((d.get("memberUids") as string[]) ?? []).length,
              createdAtMs: ms(d.get("createdAt")),
            }))
            .sort((a, b) => b.createdAtMs - a.createdAtMs),
        ),
      (e) => {
        setError(e.message);
        setRooms([]);
      },
    );
  }, [uid]);
  return { rooms, error };
}

/** Email invites waiting for me. */
export function useMyInvites(email: string | null | undefined) {
  const [invites, setInvites] = useState<SplitInvite[]>([]);
  useEffect(() => {
    if (!email) return;
    return onSnapshot(
      query(collection(getDb(), "splitInvites"), where("email", "==", email.toLowerCase())),
      (snap) =>
        setInvites(
          snap.docs.map((d) => ({
            id: d.id,
            roomId: d.get("roomId"),
            roomName: d.get("roomName"),
            email: d.get("email"),
            invitedBy: d.get("invitedBy"),
            invitedByName: d.get("invitedByName"),
          })),
        ),
      () => setInvites([]),
    );
  }, [email]);
  return invites;
}

export type SplitRoomState = {
  room: SplitRoom | null;
  members: SplitMember[];
  transactions: Transaction[];
  payments: Payment[];
  loading: boolean;
  /** "no-access": not a member (or the room was deleted — Firestore can't tell us which). */
  status: "loading" | "ok" | "no-access" | "error";
  /** true if we had access earlier in this session and then lost it (removed / deleted). */
  lostAccess: boolean;
  error: string | null;
};

/** Live room data. `attempt` re-subscribes (e.g. right after joining). */
export function useSplitRoom(roomId: string | null, attempt: number): SplitRoomState {
  const [room, setRoom] = useState<SplitRoom | null>(null);
  const [members, setMembers] = useState<SplitMember[] | null>(null);
  const [transactions, setTransactions] = useState<Transaction[] | null>(null);
  const [payments, setPayments] = useState<Payment[] | null>(null);
  const [status, setStatus] = useState<SplitRoomState["status"]>("loading");
  const [lostAccess, setLostAccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!roomId) return;
    const db = getDb();
    let hadAccess = false;
    const subs: (() => void)[] = [];
    const stopChildren = () => subs.splice(0).forEach((u) => u());

    const onDenied = (e: { code?: string; message: string }) => {
      stopChildren();
      if (e.code === "permission-denied") {
        setStatus("no-access");
        if (hadAccess) setLostAccess(true);
      } else {
        setStatus("error");
        setError(e.message);
      }
    };

    const unsubRoom = onSnapshot(
      doc(db, "splitRooms", roomId),
      (snap) => {
        if (!snap.exists()) {
          onDenied({ code: "permission-denied", message: "gone" });
          return;
        }
        const d = snap.data();
        setRoom({
          id: snap.id,
          name: d.name,
          ownerUid: d.ownerUid,
          currency: d.currency ?? "MYR",
          memberUids: d.memberUids ?? [],
          pendingInvites: d.pendingInvites ?? {},
        });
        if (!hadAccess) {
          hadAccess = true;
          setStatus("ok");
          // Subcollections are only readable once we know we're a member.
          subs.push(
            onSnapshot(
              collection(db, "splitRooms", roomId, "members"),
              (s) =>
                setMembers(
                  s.docs
                    .map((m) => ({
                      uid: m.id,
                      displayName: m.get("displayName") ?? "Someone",
                      photoURL: m.get("photoURL") ?? null,
                      email: m.get("email") ?? null,
                      joinedAtMs: ms(m.get("joinedAt")),
                    }))
                    .sort((a, b) => a.joinedAtMs - b.joinedAtMs),
                ),
              onDenied,
            ),
            onSnapshot(
              collection(db, "splitRooms", roomId, "transactions"),
              (s) =>
                setTransactions(
                  s.docs
                    .map((t) => ({
                      id: t.id,
                      title: t.get("title"),
                      amount: t.get("amount"),
                      paidBy: t.get("paidBy"),
                      createdBy: t.get("createdBy"),
                      splitMode: t.get("splitMode") ?? "even",
                      shares: t.get("shares") ?? [],
                      date: t.get("date"),
                      createdAtMs: ms(t.get("createdAt")),
                    }))
                    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAtMs - a.createdAtMs),
                ),
              onDenied,
            ),
            onSnapshot(
              collection(db, "splitRooms", roomId, "payments"),
              (s) =>
                setPayments(
                  s.docs
                    .map((p) => ({
                      id: p.id,
                      from: p.get("from"),
                      to: p.get("to"),
                      amount: p.get("amount"),
                      note: p.get("note") ?? "",
                      cleared: !!p.get("cleared"),
                      createdAtMs: ms(p.get("createdAt")),
                    }))
                    .sort((a, b) => b.createdAtMs - a.createdAtMs),
                ),
              onDenied,
            ),
          );
        }
      },
      onDenied,
    );

    return () => {
      unsubRoom();
      stopChildren();
    };
  }, [roomId, attempt]);

  const loading = status === "loading" || (status === "ok" && (members === null || transactions === null || payments === null));
  return {
    room,
    members: members ?? [],
    transactions: transactions ?? [],
    payments: payments ?? [],
    loading,
    status,
    lostAccess,
    error,
  };
}
