// SERVER ONLY helpers for the API routes.
import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { FieldValue, type DocumentReference, type Transaction } from "firebase-admin/firestore";
import type { DecodedIdToken } from "firebase-admin/auth";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import type { RoomStatus } from "@/lib/types";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Wraps a route handler so thrown HttpErrors become JSON responses. */
export function withErrors<A extends unknown[]>(handler: (req: Request, ...args: A) => Promise<Response>) {
  return async (req: Request, ...args: A): Promise<Response> => {
    try {
      return await handler(req, ...args);
    } catch (err) {
      // Let Next.js's own control-flow errors through (e.g. "this route is dynamic, don't
      // prerender it"); swallowing them would cache an error response at build time.
      unstable_rethrow(err);
      if (err instanceof HttpError) {
        return NextResponse.json({ error: err.message }, { status: err.status });
      }
      console.error("[api] unexpected error", err);
      return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
    }
  };
}

/** Reads "Authorization: Bearer <Firebase ID token>" and verifies it. */
export async function requireUser(req: Request): Promise<DecodedIdToken> {
  const header = req.headers.get("authorization") ?? "";
  const match = header.match(/^Bearer (.+)$/);
  if (!match) throw new HttpError(401, "Not signed in");
  try {
    return await getAdminAuth().verifyIdToken(match[1]);
  } catch {
    throw new HttpError(401, "Your session expired. Please sign in again.");
  }
}

/** Only emails listed in ADMIN_EMAILS can create rooms. */
export function isHostAccount(user: DecodedIdToken): boolean {
  const allowed = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const email = user.email?.toLowerCase();
  return !!email && !!user.email_verified && allowed.includes(email);
}

export function requireHostAccount(user: DecodedIdToken) {
  if (!isHostAccount(user)) throw new HttpError(403, "Only hosts can create rooms.");
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const data = await req.json();
    return data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function roomRefs(roomId: string) {
  const db = getAdminDb();
  const roomRef = db.collection("rooms").doc(roomId);
  return { db, roomRef, participantsRef: roomRef.collection("participants") };
}

export type RoomDoc = {
  name: string;
  adminUid: string;
  status: RoomStatus;
  locked: boolean;
  participantCount?: number;
};

export type ParticipantDoc = {
  displayName: string;
  photoURL: string | null;
  receiverUid: string | null;
  giverUid: string | null;
};

/** Reads the room inside a transaction; 404 if missing. */
export async function getRoom(tx: Transaction, roomRef: DocumentReference): Promise<RoomDoc> {
  const snap = await tx.get(roomRef);
  if (!snap.exists) throw new HttpError(404, "Room not found");
  return snap.data() as RoomDoc;
}

export function assertRoomHost(room: RoomDoc, uid: string) {
  if (room.adminUid !== uid) throw new HttpError(403, "Only the host can do that.");
}

/** Fresh participant document built from the verified Google account. */
export function newParticipant(user: DecodedIdToken) {
  const fallbackName = user.email ? user.email.split("@")[0] : "Someone";
  return {
    displayName: (typeof user.name === "string" && user.name.trim()) || fallbackName,
    photoURL: typeof user.picture === "string" ? user.picture : null,
    email: user.email ?? null,
    joinedAt: FieldValue.serverTimestamp(),
    receiverUid: null,
    giverUid: null,
    spunAt: null,
  };
}
