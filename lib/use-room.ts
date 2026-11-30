"use client";

import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, orderBy, query } from "firebase/firestore";
import { getDb } from "@/lib/firebase-client";
import type { Participant, Room } from "@/lib/types";

/** Live room + participants. Pass null to stay idle (e.g. before sign-in). */
export function useRoom(roomId: string | null) {
  const [room, setRoom] = useState<Room | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [roomLoaded, setRoomLoaded] = useState(false);
  const [partsLoaded, setPartsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false); // existed earlier in this session, then got deleted

  useEffect(() => {
    if (!roomId) return;
    let existed = false;

    const unsubRoom = onSnapshot(
      doc(getDb(), "rooms", roomId),
      (snap) => {
        if (snap.exists()) existed = true;
        else if (existed) setDeleted(true);
        setRoom(snap.exists() ? ({ id: snap.id, ...snap.data() } as Room) : null);
        setRoomLoaded(true);
      },
      (e) => setError(e.message),
    );

    const unsubParts = onSnapshot(
      query(collection(getDb(), "rooms", roomId, "participants"), orderBy("joinedAt")),
      (snap) => {
        setParticipants(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              uid: d.id,
              displayName: data.displayName ?? "Someone",
              photoURL: data.photoURL ?? null,
              receiverUid: data.receiverUid ?? null,
              giverUid: data.giverUid ?? null,
            };
          }),
        );
        setPartsLoaded(true);
      },
      (e) => setError(e.message),
    );

    return () => {
      unsubRoom();
      unsubParts();
    };
  }, [roomId]);

  return { room, participants, loading: !(roomLoaded && partsLoaded) && !error, error, deleted };
}
