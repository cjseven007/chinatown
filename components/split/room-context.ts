import type { Payment, SplitMember, SplitRoom, Transaction } from "@/lib/split/types";

/** Everything the room's tabs and dialogs need, passed down as one object. */
export type RoomCtx = {
  roomId: string;
  room: SplitRoom;
  members: SplitMember[];
  transactions: Transaction[];
  payments: Payment[];
  me: string;
  /** Format minor units in the room's currency. */
  fmt: (minor: number) => string;
  member: (uid: string) => SplitMember;
};

export function makeMemberLookup(members: SplitMember[]) {
  const map = new Map(members.map((m) => [m.uid, m]));
  return (uid: string): SplitMember =>
    map.get(uid) ?? { uid, displayName: "Former member", photoURL: null, email: null };
}
