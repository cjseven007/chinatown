import { Suspense } from "react";
import { SplitRoomClient, SplitRoomSkeleton } from "@/components/split/SplitRoomClient";

// The room id comes from the URL at request time, so the client part streams in inside <Suspense>.
export default function SplitRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="pt-16">
          <SplitRoomSkeleton />
        </div>
      }
    >
      <SplitRoomClient />
    </Suspense>
  );
}
