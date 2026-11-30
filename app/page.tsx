"use client";

import Link from "next/link";
import { useAuth } from "@/lib/use-auth";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";

export default function Home() {
  const { user, loading, signIn, signOut } = useAuth();

  return (
    <div className="flex min-h-screen flex-col">
      <Header user={user} onSignOut={() => void signOut()} />
      <main className="flex flex-1 flex-col items-center justify-center gap-6 p-6 text-center">
        <p className="text-6xl">🏮🎡🏮</p>
        <h1 className="text-4xl font-bold">Chinatown Gift Exchange</h1>
        <p className="text-muted-foreground max-w-md">
          Spin the wheel to find out who you&apos;re getting a gift for. Everyone gives one, everyone gets one, and nobody
          draws themselves.
        </p>

        {loading ? null : !user ? (
          <Button size="lg" onClick={() => signIn().catch(() => {})}>
            Sign in with Google
          </Button>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <p className="text-sm">Got an invite link from your host? Just open it.</p>
            <Button asChild variant="outline">
              <Link href="/admin">I&apos;m the host →</Link>
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}
