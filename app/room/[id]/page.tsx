import { Suspense } from "react";
import { RoomClient } from "@/components/RoomClient";
import { LobbySkeleton } from "@/components/Lobby";

// The room id comes from the URL at request time, so the client part streams in inside <Suspense>.
export default function RoomPage() {
  return (
    <Suspense
      fallback={
        <div className="pt-16">
          <LobbySkeleton />
        </div>
      }
    >
      <RoomClient />
    </Suspense>
  );
}
