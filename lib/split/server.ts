// SERVER ONLY helpers for the budget-split API routes.
import { FieldPath, FieldValue, type DocumentReference, type Transaction as FsTransaction } from "firebase-admin/firestore";
import type { DecodedIdToken } from "firebase-admin/auth";
import { getAdminDb } from "@/lib/firebase-admin";
import { HttpError } from "@/lib/server";
import type { Payment, SplitMode, Transaction, TransactionInput } from "@/lib/split/types";

export const SUPPORTED_CURRENCIES = ["MYR", "SGD", "USD", "EUR", "GBP", "JPY", "KRW", "THB", "IDR", "CNY", "AUD", "TWD", "HKD"];

export function splitRefs(roomId: string) {
  const db = getAdminDb();
  const roomRef = db.collection("splitRooms").doc(roomId);
  return {
    db,
    roomRef,
    membersRef: roomRef.collection("members"),
    txRef: roomRef.collection("transactions"),
    payRef: roomRef.collection("payments"),
  };
}

export type SplitRoomDoc = {
  name: string;
  ownerUid: string;
  currency: string;
  memberUids: string[];
  pendingInvites?: Record<string, { invitedBy: string; invitedByName: string }>;
};

export async function getSplitRoom(tx: FsTransaction, roomRef: DocumentReference): Promise<SplitRoomDoc> {
  const snap = await tx.get(roomRef);
  if (!snap.exists) throw new HttpError(404, "This room doesn't exist (it may have been deleted).");
  return snap.data() as SplitRoomDoc;
}

export function assertMember(room: SplitRoomDoc, uid: string) {
  if (!room.memberUids.includes(uid)) throw new HttpError(403, "You're not a member of this room.");
}

export function memberData(user: DecodedIdToken) {
  const fallback = user.email ? user.email.split("@")[0] : "Someone";
  return {
    displayName: (typeof user.name === "string" && user.name.trim()) || fallback,
    photoURL: typeof user.picture === "string" ? user.picture : null,
    email: user.email?.toLowerCase() ?? null,
    joinedAt: FieldValue.serverTimestamp(),
  };
}

export const displayNameOf = (user: DecodedIdToken) =>
  (typeof user.name === "string" && user.name.trim()) || user.email?.split("@")[0] || "Someone";

/** Invite doc id: one invite per (room, email). Emails can't contain "/", so this is a safe id. */
export const inviteDocId = (roomId: string, email: string) => `${roomId}__${email}`;

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length <= 254;

/** Reads every transaction and payment of a room inside a Firestore transaction. */
export async function loadLedger(tx: FsTransaction, roomId: string) {
  const { txRef, payRef } = splitRefs(roomId);
  const [txSnap, paySnap] = await Promise.all([tx.get(txRef), tx.get(payRef)]);
  const transactions = txSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Transaction, "id">) }));
  const payments = paySnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Payment, "id">) }));
  return { transactions, payments, txSnap, paySnap };
}

/** Validates and normalises a transaction body from the client. */
export function parseTransactionInput(body: Record<string, unknown>, memberUids: string[]): TransactionInput {
  const title = String(body.title ?? "").trim().slice(0, 80);
  if (!title) throw new HttpError(400, "Give the expense a name.");

  const amount = body.amount;
  if (!Number.isSafeInteger(amount) || (amount as number) <= 0) throw new HttpError(400, "Enter an amount above zero.");
  if ((amount as number) > 100_000_000_00) throw new HttpError(400, "That amount is too large.");

  const paidBy = String(body.paidBy ?? "");
  if (!memberUids.includes(paidBy)) throw new HttpError(400, "The person who paid must be in the room.");

  const splitMode = body.splitMode === "custom" ? "custom" : ("even" as SplitMode);

  if (!Array.isArray(body.shares) || body.shares.length === 0) throw new HttpError(400, "Choose who this is split between.");
  const seen = new Set<string>();
  const shares = body.shares.map((raw) => {
    const s = raw as { uid?: unknown; amount?: unknown };
    const uid = String(s.uid ?? "");
    if (!memberUids.includes(uid)) throw new HttpError(400, "Everyone in the split must be in the room.");
    if (seen.has(uid)) throw new HttpError(400, "Someone is listed twice in the split.");
    seen.add(uid);
    if (!Number.isSafeInteger(s.amount) || (s.amount as number) < 0) throw new HttpError(400, "Each share must be zero or more.");
    return { uid, amount: s.amount as number };
  });
  const sum = shares.reduce((a, s) => a + s.amount, 0);
  if (sum !== amount) throw new HttpError(400, "The shares don't add up to the total.");
  if (splitMode === "even") {
    const amounts = shares.map((s) => s.amount);
    if (Math.max(...amounts) - Math.min(...amounts) > 1) throw new HttpError(400, "An even split must give everyone the same amount.");
  }

  const date = String(body.date ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new HttpError(400, "Pick a valid date.");

  return { title, amount: amount as number, paidBy, splitMode, shares, date };
}

/**
 * Update with explicit field paths. Needed because pendingInvites is keyed by email and
 * emails contain dots, which a plain "a.b.c" string would treat as nested fields.
 */
export function updateFields(
  tx: FsTransaction,
  ref: DocumentReference,
  fields: [string | FieldPath, unknown][],
) {
  if (fields.length === 0) return;
  const [[firstField, firstValue], ...rest] = fields;
  tx.update(ref, firstField, firstValue, ...rest.flat());
}

export const invitePath = (email: string) => new FieldPath("pendingInvites", email);
