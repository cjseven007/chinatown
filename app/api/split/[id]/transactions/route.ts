import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { readJson, requireUser, withErrors } from "@/lib/server";
import { assertMember, getSplitRoom, parseTransactionInput, splitRefs } from "@/lib/split/server";

/** Any member adds an expense. Body: TransactionInput */
export const POST = withErrors(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const user = await requireUser(req);
  const body = await readJson(req);
  const { db, roomRef, txRef } = splitRefs(id);
  const newRef = txRef.doc();

  await db.runTransaction(async (tx) => {
    const room = await getSplitRoom(tx, roomRef);
    assertMember(room, user.uid);
    const input = parseTransactionInput(body, room.memberUids);
    tx.set(newRef, {
      ...input,
      shares: input.shares.map((s) => ({ ...s, settled: false })),
      createdBy: user.uid,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
  return NextResponse.json({ id: newRef.id });
});
