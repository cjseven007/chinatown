"use client";

import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase-client";
import type { Participant, Room } from "@/lib/types";

/** Live room + participants. Pass null to stay idle (e.g. before sign-in). */
export function useRoom(roomId: string | null) {
  const [room, setRoom] = useState<Room | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [roomLoaded, setRoomLoaded] = useState(false);
  const [partsLoaded, setPartsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!roomId) return;

    const unsubRoom = onSnapshot(
      doc(db, "rooms", roomId),
      (snap) => {
        setRoom(snap.exists() ? ({ id: snap.id, ...snap.data() } as Room) : null);
        setRoomLoaded(true);
      },
      (e) => setError(e.message),
    );

    const unsubParts = onSnapshot(
      query(collection(db, "rooms", roomId, "participants"), orderBy("joinedAt")),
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

  return { room, participants, loading: !(roomLoaded && partsLoaded) && !error, error };
}
