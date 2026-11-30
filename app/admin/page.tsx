"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { collection, onSnapshot, query, where, type Timestamp } from "firebase/firestore";
import { toast } from "sonner";
import { db } from "@/lib/firebase-client";
import { useAuth } from "@/lib/use-auth";
import { apiPost, errorMessage } from "@/lib/api";
import type { RoomStatus } from "@/lib/types";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type RoomRow = { id: string; name: string; status: RoomStatus; createdAt: number };

const STATUS_LABEL: Record<RoomStatus, string> = {
  lobby: "🟡 Lobby",
  spinning: "🎡 Spinning",
  done: "✅ Done",
};

export default function AdminPage() {
  const router = useRouter();
  const { user, loading, signIn, signOut } = useAuth();
  const [name, setName] = useState("Chinatown Gift Exchange");
  const [hostPlays, setHostPlays] = useState(true);
  const [creating, setCreating] = useState(false);
  const [rooms, setRooms] = useState<RoomRow[]>([]);

  // My rooms, live. (Single `where` → no composite index needed; we sort in the browser.)
  useEffect(() => {
    if (!user) return;
    return onSnapshot(query(collection(db, "rooms"), where("adminUid", "==", user.uid)), (snap) => {
      setRooms(
        snap.docs
          .map((d) => ({
            id: d.id,
            name: d.get("name") as string,
            status: d.get("status") as RoomStatus,
            createdAt: (d.get("createdAt") as Timestamp | null)?.toMillis() ?? Date.now(),
          }))
          .sort((a, b) => b.createdAt - a.createdAt),
      );
    });
  }, [user]);

  async function createRoom(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const { roomId } = await apiPost<{ roomId: string }>("/api/rooms", { name, hostPlays });
      router.push(`/room/${roomId}`);
    } catch (err) {
      toast.error(errorMessage(err));
      setCreating(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header user={user} onSignOut={() => void signOut()} />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-4">
        {loading ? (
          <p className="text-center">Loading…</p>
        ) : !user ? (
          <div className="flex flex-col items-center gap-4 py-16 text-center">
            <h1 className="text-2xl font-bold">Host sign-in</h1>
            <Button onClick={() => signIn().catch(() => {})}>Sign in with Google</Button>
          </div>
        ) : (
          <>
            <Card>
              <CardHeader>
                <CardTitle>Create a room</CardTitle>
                <CardDescription>You&apos;ll get an invite link to send to your friends.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={createRoom} className="flex flex-col gap-4">
                  <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Room name" required />
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="accent-primary size-4"
                      checked={hostPlays}
                      onChange={(e) => setHostPlays(e.target.checked)}
                    />
                    I&apos;m playing too (put me on the wheel)
                  </label>
                  <Button type="submit" disabled={creating || !name.trim()}>
                    {creating ? "Creating…" : "Create room"}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Your rooms</CardTitle>
              </CardHeader>
              <CardContent>
                {rooms.length === 0 ? (
                  <p className="text-muted-foreground text-sm">No rooms yet.</p>
                ) : (
                  <ul className="divide-y">
                    {rooms.map((r) => (
                      <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <p className="truncate font-medium">{r.name}</p>
                          <p className="text-muted-foreground text-xs">{STATUS_LABEL[r.status]}</p>
                        </div>
                        <Button asChild variant="outline" size="sm">
                          <Link href={`/room/${r.id}`}>Open</Link>
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}
