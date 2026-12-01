import type { Payment, Share, Transaction } from "@/lib/split/types";

/* -------------------------------------------------------------------------- */
/* Money                                                                      */
/* -------------------------------------------------------------------------- */

/** "12.5" → 1250. Returns null for invalid input (negative, >2 decimals, letters). */
export function parseMoney(input: string): number | null {
  const s = input.trim().replace(/,/g, "");
  if (!/^\d+(\.\d{0,2})?$|^\.\d{1,2}$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  const cents = Number(whole || "0") * 100 + Number((frac + "00").slice(0, 2));
  return Number.isSafeInteger(cents) ? cents : null;
}

/** 1250 → "12.50" (for putting back into an input). */
export const toInputValue = (minor: number) => (minor / 100).toFixed(2);

const formatters = new Map<string, Intl.NumberFormat>();
/** 1250, "MYR" → "RM 12.50" (locale-aware). */
export function formatMoney(minor: number, currency: string): string {
  let f = formatters.get(currency);
  if (!f) {
    try {
      f = new Intl.NumberFormat("en-MY", { style: "currency", currency, minimumFractionDigits: 2 });
    } catch {
      f = new Intl.NumberFormat("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    formatters.set(currency, f);
  }
  return f.format(minor / 100);
}

/** Split a total evenly; leftover cents go to the first people so the sum is exact. */
export function splitEvenly(total: number, uids: string[]): { uid: string; amount: number }[] {
  if (uids.length === 0) return [];
  const base = Math.floor(total / uids.length);
  const remainder = total - base * uids.length;
  return uids.map((uid, i) => ({ uid, amount: base + (i < remainder ? 1 : 0) }));
}

/* -------------------------------------------------------------------------- */
/* Balances                                                                   */
/* -------------------------------------------------------------------------- */

/** A share is an open debt if it isn't settled and isn't the payer's own share. */
export const isOpenDebt = (t: Pick<Transaction, "paidBy">, s: Share) => !s.settled && s.uid !== t.paidBy && s.amount > 0;

type Ledger = Pick<Transaction, "paidBy" | "shares">[];
type PaymentLedger = Pick<Payment, "from" | "to" | "amount" | "cleared">[];

/**
 * Net position per person. Positive = others owe them; negative = they owe.
 * Counts open (unsettled) shares and active (not cleared) payments.
 */
export function netBalances(transactions: Ledger, payments: PaymentLedger): Map<string, number> {
  const net = new Map<string, number>();
  const add = (uid: string, v: number) => net.set(uid, (net.get(uid) ?? 0) + v);
  for (const t of transactions) {
    for (const s of t.shares) {
      if (!isOpenDebt(t, s)) continue;
      add(t.paidBy, s.amount);
      add(s.uid, -s.amount);
    }
  }
  for (const p of payments) {
    if (p.cleared) continue;
    add(p.from, p.amount); // paying reduces what you owe
    add(p.to, -p.amount);
  }
  return net;
}

export type Debt = { from: string; to: string; amount: number };

/**
 * "Pair by pair": for every pair of people, the net amount one owes the other,
 * after offsetting debts in both directions and payments between them.
 */
export function pairwiseDebts(transactions: Ledger, payments: PaymentLedger): Debt[] {
  // owed[a][b] = how much a owes b (gross, one direction)
  const key = (a: string, b: string) => `${a}\u0000${b}`;
  const gross = new Map<string, number>();
  const add = (from: string, to: string, v: number) => gross.set(key(from, to), (gross.get(key(from, to)) ?? 0) + v);

  for (const t of transactions) {
    for (const s of t.shares) if (isOpenDebt(t, s)) add(s.uid, t.paidBy, s.amount);
  }
  for (const p of payments) if (!p.cleared) add(p.to, p.from, p.amount); // a payment from→to offsets from's debt to `to`

  const seen = new Set<string>();
  const debts: Debt[] = [];
  for (const k of gross.keys()) {
    const [a, b] = k.split("\u0000");
    const pair = a < b ? key(a, b) : key(b, a);
    if (seen.has(pair)) continue;
    seen.add(pair);
    const diff = (gross.get(key(a, b)) ?? 0) - (gross.get(key(b, a)) ?? 0);
    if (diff > 0) debts.push({ from: a, to: b, amount: diff });
    else if (diff < 0) debts.push({ from: b, to: a, amount: -diff });
  }
  return debts.sort((x, y) => y.amount - x.amount);
}

/** Net between exactly two people: positive = a owes b. */
export function pairNet(a: string, b: string, transactions: Ledger, payments: PaymentLedger): number {
  const d = pairwiseDebts(transactions, payments).find(
    (x) => (x.from === a && x.to === b) || (x.from === b && x.to === a),
  );
  if (!d) return 0;
  return d.from === a ? d.amount : -d.amount;
}

/**
 * "Fewest transfers": settle everyone's net balance with as few payments as possible
 * (greedy: largest debtor pays largest creditor). At most n-1 transfers.
 */
export function simplifyDebts(net: Map<string, number>): Debt[] {
  const creditors = [...net].filter(([, v]) => v > 0).map(([uid, v]) => ({ uid, v }));
  const debtors = [...net].filter(([, v]) => v < 0).map(([uid, v]) => ({ uid, v: -v }));
  const out: Debt[] = [];
  creditors.sort((a, b) => b.v - a.v || a.uid.localeCompare(b.uid));
  debtors.sort((a, b) => b.v - a.v || a.uid.localeCompare(b.uid));
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].v, creditors[j].v);
    if (amount > 0) out.push({ from: debtors[i].uid, to: creditors[j].uid, amount });
    debtors[i].v -= amount;
    creditors[j].v -= amount;
    if (debtors[i].v === 0) i++;
    if (creditors[j].v === 0) j++;
  }
  return out;
}

/**
 * After a payment is recorded, decide what can be marked as settled automatically:
 * - If EVERYONE is square → every open share and every active payment.
 * - Else if the two people in the payment are square with each other → every open share
 *   between them (both directions) and the active payments between them.
 */
export function autoClearPlan(
  transactions: Pick<Transaction, "id" | "paidBy" | "shares">[],
  payments: Pick<Payment, "id" | "from" | "to" | "amount" | "cleared">[],
  pair: { a: string; b: string },
): { scope: "none" | "pair" | "all"; shares: { txId: string; uid: string }[]; paymentIds: string[] } {
  const net = netBalances(transactions, payments);
  const everyoneSquare = [...net.values()].every((v) => v === 0);

  const inPair = (x: string, y: string) => (x === pair.a && y === pair.b) || (x === pair.b && y === pair.a);
  const pairSquare = pairNet(pair.a, pair.b, transactions, payments) === 0;
  if (!everyoneSquare && !pairSquare) return { scope: "none", shares: [], paymentIds: [] };

  const shares: { txId: string; uid: string }[] = [];
  for (const t of transactions) {
    for (const s of t.shares) {
      if (!isOpenDebt(t, s)) continue;
      if (everyoneSquare || inPair(s.uid, t.paidBy)) shares.push({ txId: t.id, uid: s.uid });
    }
  }
  const paymentIds = payments.filter((p) => !p.cleared && (everyoneSquare || inPair(p.from, p.to))).map((p) => p.id);
  return { scope: everyoneSquare ? "all" : "pair", shares, paymentIds };
}

/** Totals per person for the summary: what they paid and what their share of costs was. */
export function spendingTotals(transactions: Ledger & Pick<Transaction, "amount">[]): Map<string, { paid: number; share: number }> {
  const m = new Map<string, { paid: number; share: number }>();
  const get = (uid: string) => m.get(uid) ?? (m.set(uid, { paid: 0, share: 0 }), m.get(uid)!);
  for (const t of transactions) {
    get(t.paidBy).paid += t.amount;
    for (const s of t.shares) get(s.uid).share += s.amount;
  }
  return m;
}

/** Does this person appear anywhere in the ledger? (Blocks leaving / removal.) */
export function isInvolved(
  uid: string,
  transactions: Pick<Transaction, "paidBy" | "shares" | "createdBy">[],
  payments: Pick<Payment, "from" | "to">[],
): boolean {
  return (
    transactions.some((t) => t.paidBy === uid || t.createdBy === uid || t.shares.some((s) => s.uid === uid)) ||
    payments.some((p) => p.from === uid || p.to === uid)
  );
}

/** Settled progress for one transaction, ignoring the payer's own share. */
export function settleProgress(t: Pick<Transaction, "paidBy" | "shares">): { settled: number; total: number } {
  const debts = t.shares.filter((s) => s.uid !== t.paidBy && s.amount > 0);
  return { settled: debts.filter((s) => s.settled).length, total: debts.length };
}
