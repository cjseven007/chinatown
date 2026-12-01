/**
 * Turns whatever the user pasted into a room id.
 * Accepts a full invite link (any domain, with or without query string) or just the id.
 * `segment` is the path before the id: "room" (gift exchange) or "split/r" (budget split).
 */
export function parseLinkInput(input: string, segment: string): string | null {
  const s = input.trim();
  if (!s) return null;
  const escaped = segment.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  const fromLink = s.match(new RegExp(`/${escaped}/([A-Za-z0-9_-]{6,})`));
  if (fromLink) return fromLink[1];
  if (!s.includes("/") && /^[A-Za-z0-9_-]{6,}$/.test(s)) return s;
  return null;
}

export const parseRoomInput = (input: string) => parseLinkInput(input, "room");

const origin = () => (typeof window === "undefined" ? "" : window.location.origin);
export const roomUrl = (roomId: string) => `${origin()}/room/${roomId}`;
export const splitRoomUrl = (roomId: string) => `${origin()}/split/r/${roomId}`;
