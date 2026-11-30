// SERVER ONLY — never import this from a "use client" file.
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

/** Trims whitespace and one pair of surrounding quotes (a common copy-paste mistake in Vercel). */
export function cleanEnv(value: string | undefined): string {
  const v = (value ?? "").trim();
  const quoted =
    v.length >= 2 && (v[0] === '"' || v[0] === "'") && v[v.length - 1] === v[0];
  return quoted ? v.slice(1, -1).trim() : v;
}

// Lazy init: so `next build` doesn't crash if env vars aren't present at build time.
function getAdminApp(): App {
  const existing = getApps();
  if (existing.length) return existing[0]!;

  const projectId = cleanEnv(process.env.FIREBASE_PROJECT_ID);
  const clientEmail = cleanEnv(process.env.FIREBASE_CLIENT_EMAIL);
  // Works whether the key was pasted with literal "\n" (as in the JSON file) or real line breaks.
  const privateKey = cleanEnv(process.env.FIREBASE_PRIVATE_KEY).replace(
    /\\n/g,
    "\n",
  );

  const missing = [
    !projectId && "FIREBASE_PROJECT_ID",
    !clientEmail && "FIREBASE_CLIENT_EMAIL",
    !privateKey && "FIREBASE_PRIVATE_KEY",
  ].filter(Boolean);
  if (missing.length)
    throw new Error(`Missing env vars on the server: ${missing.join(", ")}`);
  if (!privateKey.includes("BEGIN PRIVATE KEY")) {
    throw new Error(
      "FIREBASE_PRIVATE_KEY doesn't look like a private key (it should start with -----BEGIN PRIVATE KEY-----)",
    );
  }

  return initializeApp({
    credential: cert({ projectId, clientEmail, privateKey }),
  });
}

export const getAdminAuth = () => getAuth(getAdminApp());
export const getAdminDb = () => getFirestore(getAdminApp());
