import { randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getRoom, HttpError, requireUser, roomRefs, withErrors, type ParticipantDoc } from "@/lib/server";
import type { SpinResponse } from "@/lib/types";


export const POST = withErrors(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const user = await requireUser(req);
  const { db, roomRef, participantsRef } = roomRefs(id);

  // Everything happens inside ONE transaction. If two people spin at the same moment and
  // both try to take the same person, Firestore detects the conflict and re-runs one of
  // them with fresh data → duplicates are impossible.
  const result = await db.runTransaction<SpinResponse>(async (tx) => {
    // All reads first (Firestore rule: reads before writes in a transaction).
    const room = await getRoom(tx, roomRef);
    const partsSnap = await tx.get(participantsRef);
    const parts = partsSnap.docs.map((d) => ({ uid: d.id, ...(d.data() as ParticipantDoc) }));

    const me = parts.find((p) => p.uid === user.uid);
    if (!me) throw new HttpError(403, "You're not in this room.");

    // Edge case: double click / refresh / two tabs / response lost on the network.
    // Spinning again just returns the result you already have.
    if (me.receiverUid) {
      const receiver = parts.find((p) => p.uid === me.receiverUid);
      return {
        receiverUid: me.receiverUid,
        receiverName: receiver?.displayName ?? "Unknown",
        alreadySpun: true,
        done: room.status === "done",
      };
    }

    if (room.status === "lobby") throw new HttpError(409, "The host hasn't started the spin yet.");
    if (room.status !== "spinning") throw new HttpError(409, "Spinning is already over.");

    // Integrity check: the player list was frozen at Start. If it changed (e.g. someone
    // was deleted by hand in the console), refuse instead of producing a broken result.
    if (room.participantCount !== undefined && parts.length !== room.participantCount) {
      throw new HttpError(409, "The player list changed after Start. Ask the host to reset the room.");
    }
    if (parts.length < 2) throw new HttpError(409, "Need at least 2 people to spin.");

    // People who still need to spin (includes me).
    const remainingSpinners = parts.filter((p) => !p.receiverUid);

    // Anyone not picked yet, except myself.
    let eligible = parts.filter((p) => p.uid !== me.uid && !p.giverUid);

    // DEAD-END GUARD — this is what guarantees nobody is left unselected:
    // when only 2 spinners are left (me + other) and `other` hasn't been picked by anyone,
    // I MUST pick them. Otherwise the last spinner would be left with only themselves.
    // (With 2+ people remaining in any other situation, a valid finish always exists.)
    if (remainingSpinners.length === 2) {
      const other = remainingSpinners.find((p) => p.uid !== me.uid)!;
      if (!other.giverUid) eligible = [other];
    }

    if (eligible.length === 0) {
      throw new HttpError(409, "No valid match left. Ask the host to reset the room.");
    }

    const receiver = eligible[randomInt(eligible.length)]; // crypto-grade randomness

    tx.update(participantsRef.doc(me.uid), {
      receiverUid: receiver.uid,
      spunAt: FieldValue.serverTimestamp(),
    });
    tx.update(participantsRef.doc(receiver.uid), { giverUid: me.uid });

    // The session ends ONLY when, after this spin, every single person has spun
    // (has a receiver) AND every single person has been picked (has a giver).
    const spunAfter = parts.filter((p) => p.receiverUid || p.uid === me.uid).length;
    const pickedAfter = parts.filter((p) => p.giverUid || p.uid === receiver.uid).length;
    const done = spunAfter === parts.length && pickedAfter === parts.length;

    if (done) {
      tx.update(roomRef, { status: "done", finishedAt: FieldValue.serverTimestamp() });
    }

    return { receiverUid: receiver.uid, receiverName: receiver.displayName, alreadySpun: false, done };
  });

  return NextResponse.json(result);
});
