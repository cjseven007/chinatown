"use client";

import { createContext, useContext, useEffect, useState } from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as fbSignOut,
  type User,
} from "firebase/auth";
import { toast } from "sonner";
import { getClientAuth, googleProvider } from "@/lib/firebase-client";

type AuthState = {
  user: User | null;
  loading: boolean;
  /** null = still checking (or signed out). true = this account may create rooms (ADMIN_EMAILS). */
  isHost: boolean | null;
  /** Why the server says this account isn't a host (shown on the My rooms page). */
  hostReason: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

/** One auth subscription for the whole app (top bar, drawer and pages all share it). */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [host, setHost] = useState<{
    uid: string;
    isHost: boolean;
    reason: string | null;
  } | null>(null);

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
        toast.error(
          e instanceof Error ? e.message : "Couldn't start Firebase.",
        );
      });
    }
  }, []);

  // Ask the server whether this account is a host (so we can show/hide host-only UI).
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      let result: { isHost: boolean; reason: string | null };
      try {
        const token = await user.getIdToken();
        const res = await fetch("/api/me", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const raw = await res.text();
        let data: { isHost?: boolean; reason?: string; error?: string } = {};
        try {
          data = JSON.parse(raw);
        } catch {
          /* not JSON: the function crashed before our code could answer (see below) */
        }
        if (res.ok) {
          result = { isHost: !!data.isHost, reason: data.reason ?? null };
        } else {
          // Vercel puts its own error code in a header when a function crashes,
          // e.g. FUNCTION_INVOCATION_FAILED. Show it so the cause can be found in Vercel → Logs.
          const vercelCode = res.headers.get("x-vercel-error");
          const vercelId = res.headers.get("x-vercel-id");
          result = {
            isHost: false,
            reason:
              data.error ??
              [
                `The server crashed (HTTP ${res.status}${vercelCode ? `, ${vercelCode}` : ""}).`,
                "Open Vercel → your project → Logs, and look for the /api/me request.",
                vercelId ? `Request id: ${vercelId}` : raw.slice(0, 160),
              ].join(" "),
          };
          // A 500 here means the deployment is misconfigured; say so instead of failing silently.
          if (res.status >= 500) toast.error(result.reason ?? "Server error");
        }
      } catch {
        result = {
          isHost: false,
          reason: "Couldn't reach the server to check host access.",
        };
      }
      if (!cancelled) setHost({ uid: user.uid, ...result });
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  async function signIn() {
    try {
      await signInWithPopup(getClientAuth(), googleProvider);
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (
        code === "auth/popup-closed-by-user" ||
        code === "auth/cancelled-popup-request"
      )
        return;
      if (code === "auth/unauthorized-domain") {
        toast.error(
          "This domain isn't allowed yet. Add it in Firebase → Authentication → Settings → Authorized domains.",
        );
        return;
      }
      toast.error(e instanceof Error ? e.message : "Sign-in failed.");
    }
  }

  async function signOut() {
    await fbSignOut(getClientAuth());
  }

  const known = user && host?.uid === user.uid ? host : null;
  const isHost = known ? known.isHost : null;
  const hostReason = known ? known.reason : null;

  return (
    <AuthContext.Provider
      value={{ user, loading, isHost, hostReason, signIn, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
