/**
 * Turns whatever the user pasted into a room id.
 * Accepts a full invite link (any domain, with or without query string) or just the id.
 */
export function parseRoomInput(input: string): string | null {
  const s = input.trim();
  if (!s) return null;
  const fromLink = s.match(/\/room\/([A-Za-z0-9_-]{6,})/);
  if (fromLink) return fromLink[1];
  if (/^[A-Za-z0-9_-]{6,}$/.test(s)) return s;
  return null;
}

export const roomUrl = (roomId: string) =>
  typeof window === "undefined" ? `/room/${roomId}` : `${window.location.origin}/room/${roomId}`;
