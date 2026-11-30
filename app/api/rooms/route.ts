import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import { HttpError, newParticipant, readJson, requireHostAccount, requireUser, withErrors } from "@/lib/server";


/** Host creates a room. Body: { name: string, hostPlays: boolean } */
export const POST = withErrors(async (req: Request) => {
  const user = await requireUser(req);
  requireHostAccount(user);

  const body = await readJson(req);
  const name = String(body.name ?? "").trim().slice(0, 60);
  if (!name) throw new HttpError(400, "Give the room a name.");
  const hostPlays = body.hostPlays !== false;

  const db = getAdminDb();
  const roomRef = db.collection("rooms").doc(); // random 20-char id → the invite link can't be guessed
  const batch = db.batch();
  batch.set(roomRef, {
    name,
    adminUid: user.uid,
    status: "lobby",
    locked: false,
    createdAt: FieldValue.serverTimestamp(),
    startedAt: null,
    finishedAt: null,
  });
  if (hostPlays) batch.set(roomRef.collection("participants").doc(user.uid), newParticipant(user));
  await batch.commit();

  return NextResponse.json({ roomId: roomRef.id });
});
