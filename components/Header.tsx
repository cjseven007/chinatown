"use client";

import Link from "next/link";
import type { User } from "firebase/auth";
import { Button } from "@/components/ui/button";

export function Header({ user, onSignOut }: { user: User | null; onSignOut: () => void }) {
  return (
    <header className="flex items-center justify-between border-b bg-white/70 px-4 py-3 backdrop-blur">
      <Link href="/" className="text-lg font-bold">
        🏮 Chinatown
      </Link>
      {user && (
        <div className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground hidden sm:inline">{user.displayName ?? user.email}</span>
          <Button variant="outline" size="sm" onClick={onSignOut}>
            Sign out
          </Button>
        </div>
      )}
    </header>
  );
}
