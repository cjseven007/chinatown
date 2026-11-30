"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, signInWithPopup, signOut as fbSignOut, type User } from "firebase/auth";
import { toast } from "sonner";
import { getClientAuth, googleProvider } from "@/lib/firebase-client";

type AuthState = {
  user: User | null;
  loading: boolean;
  /** null = still checking (or signed out). true = this account may create rooms (ADMIN_EMAILS). */
  isHost: boolean | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

/** One auth subscription for the whole app (top bar, drawer and pages all share it). */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [host, setHost] = useState<{ uid: string; isHost: boolean } | null>(null);

  useEffect(() => {
    try {
      return onAuthStateChanged(getClientAuth(), (u) => {
        setUser(u);
        setLoading(false);
      });
    } catch (e) {
      // e.g. env vars missing → readable message instead of a white screen
      console.error(e);
      queueMicrotask(() => {
        setLoading(false);
        toast.error(e instanceof Error ? e.message : "Couldn't start Firebase.");
      });
    }
  }, []);

  // Ask the server whether this account is a host (so we can show/hide host-only UI).
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    user
      .getIdToken()
      .then((token) => fetch("/api/me", { headers: { Authorization: `Bearer ${token}` } }))
      .then((r) => (r.ok ? r.json() : { isHost: false }))
      .then((d: { isHost?: boolean }) => !cancelled && setHost({ uid: user.uid, isHost: !!d.isHost }))
      .catch(() => !cancelled && setHost({ uid: user.uid, isHost: false }));
    return () => {
      cancelled = true;
    };
  }, [user]);

  async function signIn() {
    try {
      await signInWithPopup(getClientAuth(), googleProvider);
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return;
      if (code === "auth/unauthorized-domain") {
        toast.error("This domain isn't allowed yet. Add it in Firebase → Authentication → Settings → Authorized domains.");
        return;
      }
      toast.error(e instanceof Error ? e.message : "Sign-in failed.");
    }
  }

  async function signOut() {
    await fbSignOut(getClientAuth());
  }

  const isHost = user && host?.uid === user.uid ? host.isHost : null;

  return <AuthContext.Provider value={{ user, loading, isHost, signIn, signOut }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
