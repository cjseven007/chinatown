// SERVER ONLY helpers for the API routes.
import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import {
  FieldValue,
  type DocumentReference,
  type Transaction,
} from "firebase-admin/firestore";
import type { DecodedIdToken } from "firebase-admin/auth";
import { cleanEnv, getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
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
export function withErrors<A extends unknown[]>(
  handler: (req: Request, ...args: A) => Promise<Response>,
) {
  return async (req: Request, ...args: A): Promise<Response> => {
    try {
      return await handler(req, ...args);
    } catch (err) {
      // Let Next.js's own control-flow errors through (e.g. "this route is dynamic, don't
      // prerender it"); swallowing them would cache an error response at build time.
      unstable_rethrow(err);
      if (err instanceof HttpError) {
        return NextResponse.json(
          { error: err.message },
          { status: err.status },
        );
      }
      console.error("[api] unexpected error", err);
      return NextResponse.json(
        { error: "Something went wrong. Please try again." },
        { status: 500 },
      );
    }
  };
}

/** Reads "Authorization: Bearer <Firebase ID token>" and verifies it. */
export async function requireUser(req: Request): Promise<DecodedIdToken> {
  const header = req.headers.get("authorization") ?? "";
  const match = header.match(/^Bearer (.+)$/);
  if (!match) throw new HttpError(401, "Not signed in");

  // Server misconfiguration is reported as a 500 with the real reason, not hidden as "signed out".
  let auth;
  try {
    auth = getAdminAuth();
  } catch (e) {
    console.error("[auth] Firebase Admin init failed", e);
    throw new HttpError(
      500,
      `Server setup problem: ${e instanceof Error ? e.message : String(e)}`,
    );
  }

  try {
    return await auth.verifyIdToken(match[1]);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (message.includes('"aud"') || message.includes("audience")) {
      console.error("[auth] project mismatch", message);
      throw new HttpError(
        500,
        "Server setup problem: FIREBASE_PROJECT_ID on the server doesn't match NEXT_PUBLIC_FIREBASE_PROJECT_ID.",
      );
    }
    throw new HttpError(401, "Your session expired. Please sign in again.");
  }
}

/** Emails from ADMIN_EMAILS. Tolerates quotes, spaces, and commas/semicolons/newlines as separators. */
export function hostEmails(): string[] {
  return cleanEnv(process.env.ADMIN_EMAILS)
    .split(/[\s,;]+/)
    .map((e) => cleanEnv(e).toLowerCase())
    .filter(Boolean);
}

/** Is this account allowed to create rooms? Includes a human-readable reason when it isn't. */
export function hostCheck(user: DecodedIdToken): {
  isHost: boolean;
  reason?: string;
} {
  const allowed = hostEmails();
  const email = user.email?.toLowerCase();
  if (allowed.length === 0) {
    return {
      isHost: false,
      reason:
        "ADMIN_EMAILS isn't set on this deployment. Add it in Vercel → Settings → Environment Variables (for this environment), then redeploy.",
    };
  }
  if (!email)
    return {
      isHost: false,
      reason: "Your Google account has no email address.",
    };
  if (!user.email_verified)
    return { isHost: false, reason: `${email} isn't verified with Google.` };
  if (!allowed.includes(email)) {
    return {
      isHost: false,
      reason: `${email} isn't in ADMIN_EMAILS on this deployment (${allowed.length} email${allowed.length === 1 ? "" : "s"} listed).`,
    };
  }
  return { isHost: true };
}

export function isHostAccount(user: DecodedIdToken): boolean {
  return hostCheck(user).isHost;
}

export function requireHostAccount(user: DecodedIdToken) {
  const { isHost, reason } = hostCheck(user);
  if (!isHost)
    throw new HttpError(403, reason ?? "Only hosts can create rooms.");
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const data = await req.json();
    return data && typeof data === "object"
      ? (data as Record<string, unknown>)
      : {};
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
export async function getRoom(
  tx: Transaction,
  roomRef: DocumentReference,
): Promise<RoomDoc> {
  const snap = await tx.get(roomRef);
  if (!snap.exists) throw new HttpError(404, "Room not found");
  return snap.data() as RoomDoc;
}

export function assertRoomHost(room: RoomDoc, uid: string) {
  if (room.adminUid !== uid)
    throw new HttpError(403, "Only the host can do that.");
}

/** Fresh participant document built from the verified Google account. */
export function newParticipant(user: DecodedIdToken) {
  const fallbackName = user.email ? user.email.split("@")[0] : "Someone";
  return {
    displayName:
      (typeof user.name === "string" && user.name.trim()) || fallbackName,
    photoURL: typeof user.picture === "string" ? user.picture : null,
    email: user.email ?? null,
    joinedAt: FieldValue.serverTimestamp(),
    receiverUid: null,
    giverUid: null,
    spunAt: null,
  };
}
