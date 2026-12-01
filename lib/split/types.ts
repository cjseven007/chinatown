/** All money is stored as integer minor units (sen / cents) to avoid floating-point errors. */

export type SplitRoom = {
  id: string;
  name: string;
  ownerUid: string;
  currency: string; // ISO 4217, e.g. "MYR"
  memberUids: string[];
  /** Pending email invites, keyed by lowercase email. */
  pendingInvites?: Record<string, { invitedBy: string; invitedByName: string }>;
};

export type SplitMember = {
  uid: string;
  displayName: string;
  photoURL: string | null;
  email: string | null;
};

export type Share = {
  uid: string;
  amount: number; // minor units
  /** Confirmed paid back by the payer. The payer's own share is never a debt. */
  settled: boolean;
};

export type SplitMode = "even" | "custom";

export type Transaction = {
  id: string;
  title: string;
  amount: number; // total, minor units (= sum of shares)
  paidBy: string;
  createdBy: string; // only this person can edit/delete
  splitMode: SplitMode;
  shares: Share[];
  date: string; // YYYY-MM-DD
  createdAtMs: number;
};

export type Payment = {
  id: string;
  from: string; // who paid the money
  to: string; // who received it (and recorded it)
  amount: number; // minor units
  note: string;
  /** true once it has been absorbed by an automatic "all square" clear. */
  cleared: boolean;
  createdAtMs: number;
};

export type SplitInvite = {
  id: string;
  roomId: string;
  roomName: string;
  email: string;
  invitedBy: string;
  invitedByName: string;
};

/** Input for creating/editing a transaction (what the API accepts). */
export type TransactionInput = {
  title: string;
  amount: number;
  paidBy: string;
  splitMode: SplitMode;
  shares: { uid: string; amount: number }[];
  date: string;
};
