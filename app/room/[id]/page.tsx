import { Suspense } from "react";
import { RoomClient } from "@/components/RoomClient";

// The room id comes from the URL at request time, so the client part streams in inside <Suspense>.
export default function RoomPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center">Loading…</div>}>
      <RoomClient />
    </Suspense>
  );
}
