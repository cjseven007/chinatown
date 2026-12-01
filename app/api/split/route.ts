import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import { HttpError, readJson, requireUser, withErrors } from "@/lib/server";
import { memberData, SUPPORTED_CURRENCIES } from "@/lib/split/server";

/** Any signed-in user creates a split room. Body: { name, currency } */
export const POST = withErrors(async (req: Request) => {
  const user = await requireUser(req);
  const body = await readJson(req);
  const name = String(body.name ?? "").trim().slice(0, 60);
  if (!name) throw new HttpError(400, "Give the room a name.");
  const currency = String(body.currency ?? "MYR").toUpperCase();
  if (!SUPPORTED_CURRENCIES.includes(currency)) throw new HttpError(400, "Unsupported currency.");

  const db = getAdminDb();
  const roomRef = db.collection("splitRooms").doc(); // random id → link can't be guessed
  const batch = db.batch();
  batch.set(roomRef, {
    name,
    currency,
    ownerUid: user.uid,
    memberUids: [user.uid],
    pendingInvites: {},
    createdAt: FieldValue.serverTimestamp(),
  });
  batch.set(roomRef.collection("members").doc(user.uid), memberData(user));
  await batch.commit();
  return NextResponse.json({ roomId: roomRef.id });
});
