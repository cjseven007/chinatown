"use client";

import { getClientAuth } from "@/lib/firebase-client";

/**
 * Call one of our API routes with the user's Firebase ID token.
 * Throws an Error with a friendly message on failure (including a 15s timeout).
 */
export function apiPost<T = unknown>(path: string, body?: unknown): Promise<T> {
  return apiRequest<T>("POST", path, body);
}

export function apiPut<T = unknown>(path: string, body?: unknown): Promise<T> {
  return apiRequest<T>("PUT", path, body);
}

export function apiDelete<T = unknown>(path: string): Promise<T> {
  return apiRequest<T>("DELETE", path);
}

async function apiRequest<T>(method: "POST" | "PUT" | "DELETE", path: string, body?: unknown): Promise<T> {
  const user = getClientAuth().currentUser;
  if (!user) throw new Error("You're signed out. Please sign in again.");
  const token = await user.getIdToken();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const res = await fetch(path, {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
    return data as T;
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") {
      throw new Error("The server took too long. Please try again.");
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
