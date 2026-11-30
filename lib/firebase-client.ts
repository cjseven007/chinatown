import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

/*
 * LAZY init: nothing runs when this file is imported.
 * `next build` pre-renders pages on the server; if Firebase started at import time,
 * a missing/invalid env var would crash the whole build (auth/invalid-api-key).
 * These getters are only called from effects and click handlers, i.e. in the browser.
 */

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

function getFirebaseApp(): FirebaseApp {
  if (getApps().length) return getApp();
  if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
    throw new Error(
      "Firebase env vars are missing. Set the NEXT_PUBLIC_FIREBASE_* variables (in .env.local, or in Vercel) and rebuild.",
    );
  }
  return initializeApp(firebaseConfig);
}

export const getClientAuth = (): Auth => getAuth(getFirebaseApp());
export const getDb = (): Firestore => getFirestore(getFirebaseApp());
export const googleProvider = new GoogleAuthProvider(); // safe: doesn't touch the app
