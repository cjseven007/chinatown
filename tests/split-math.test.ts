// Run with: npm test   (uses an in-memory Firestore, no Firebase project needed)
import assert from "node:assert/strict";
import { parseMoney, splitEvenly, netBalances, pairwiseDebts, simplifyDebts, autoClearPlan, isInvolved, settleProgress, formatMoney } from "@/lib/split/math";

let n = 0; const t = (name: string, fn: () => void) => { fn(); n++; console.log("✓", name); };

t("parseMoney", () => {
  assert.equal(parseMoney("12.5"), 1250); assert.equal(parseMoney("12.50"), 1250); assert.equal(parseMoney("0.07"), 7);
  assert.equal(parseMoney(".5"), 50); assert.equal(parseMoney("1,234.56"), 123456); assert.equal(parseMoney("12"), 1200);
  assert.equal(parseMoney("12.345"), null); assert.equal(parseMoney("-3"), null); assert.equal(parseMoney("abc"), null); assert.equal(parseMoney(""), null);
});
t("splitEvenly exact sum", () => {
  const s = splitEvenly(1000, ["a", "b", "c"]); assert.deepEqual(s.map(x => x.amount), [334, 333, 333]);
  for (let total = 0; total < 500; total += 7) for (let k = 1; k <= 7; k++) {
    const r = splitEvenly(total, Array.from({ length: k }, (_, i) => "u" + i));
    assert.equal(r.reduce((a, x) => a + x.amount, 0), total);
    assert.ok(Math.max(...r.map(x => x.amount)) - Math.min(...r.map(x => x.amount)) <= 1);
  }
});
const tx = (id: string, paidBy: string, shares: [string, number, boolean?][]) => ({ id, paidBy, createdBy: paidBy, amount: shares.reduce((a, s) => a + s[1], 0), shares: shares.map(([uid, amount, settled]) => ({ uid, amount, settled: !!settled })) });

t("net + pairwise + payer's own share ignored", () => {
  const T = [tx("1", "A", [["A", 100], ["B", 100], ["C", 100]]), tx("2", "B", [["A", 60], ["B", 60]])];
  const net = netBalances(T, []);
  assert.equal(net.get("A"), 200 - 60); assert.equal(net.get("B"), 60 - 100); assert.equal(net.get("C"), -100);
  const pw = pairwiseDebts(T, []);
  assert.deepEqual(pw.find(d => d.from === "B")!, { from: "B", to: "A", amount: 40 }); // 100 - 60 offset
  assert.deepEqual(pw.find(d => d.from === "C")!, { from: "C", to: "A", amount: 100 });
  assert.equal([...net.values()].reduce((a, b) => a + b, 0), 0);
});
t("settled shares excluded", () => {
  const T = [tx("1", "A", [["A", 100], ["B", 100, true], ["C", 100]])];
  assert.equal(netBalances(T, []).get("B") ?? 0, 0);
  assert.deepEqual(settleProgress(T[0]), { settled: 1, total: 2 });
});
t("simplify: chain collapses to one transfer", () => {
  // C owes B 50, B owes A 50 → C pays A 50
  const T = [tx("1", "B", [["C", 50]]), tx("2", "A", [["B", 50]])];
  const s = simplifyDebts(netBalances(T, []));
  assert.deepEqual(s, [{ from: "C", to: "A", amount: 50 }]);
  assert.equal(pairwiseDebts(T, []).length, 2);
});
t("simplify: random ledgers always zero-sum and ≤ n-1 transfers", () => {
  const people = ["A", "B", "C", "D", "E", "F"]; let seed = 7; const rnd = (m: number) => (seed = (seed * 1103515245 + 12345) % 2 ** 31) % m;
  for (let k = 0; k < 300; k++) {
    const T = Array.from({ length: 1 + rnd(8) }, (_, i) => { const payer = people[rnd(6)]; const sel = people.filter(() => rnd(2)); return tx("t" + i, payer, (sel.length ? sel : [payer]).map(u => [u, 1 + rnd(5000)] as [string, number])); });
    const net = netBalances(T, []); const s = simplifyDebts(net);
    const after = new Map(net); for (const d of s) { after.set(d.from, after.get(d.from)! + d.amount); after.set(d.to, after.get(d.to)! - d.amount); }
    assert.ok([...after.values()].every(v => v === 0)); assert.ok(s.length <= Math.max(0, [...net.values()].filter(v => v !== 0).length - 1));
  }
});
t("partial payment reduces, no auto-clear", () => {
  const T = [tx("1", "A", [["A", 100], ["B", 300]])];
  const P = [{ id: "p1", from: "B", to: "A", amount: 100, cleared: false }];
  assert.equal(netBalances(T, P).get("B"), -200);
  assert.equal(autoClearPlan(T, P, { a: "A", b: "B" }).scope, "none");
});
t("full pair payment → clears shares both directions + payments", () => {
  const T = [tx("1", "A", [["A", 100], ["B", 300], ["C", 50]]), tx("2", "B", [["A", 100], ["B", 100]])];
  // B owes A 300, A owes B 100 → net 200. Payments 120 + 80.
  const P = [{ id: "p1", from: "B", to: "A", amount: 120, cleared: false }, { id: "p2", from: "B", to: "A", amount: 80, cleared: false }];
  const plan = autoClearPlan(T, P, { a: "A", b: "B" });
  assert.equal(plan.scope, "pair");
  assert.deepEqual(plan.shares, [{ txId: "1", uid: "B" }, { txId: "2", uid: "A" }]); // C's share untouched
  assert.deepEqual(plan.paymentIds, ["p1", "p2"]);
});
t("everyone square via simplified transfers → clears all", () => {
  const T = [tx("1", "B", [["C", 50]]), tx("2", "A", [["B", 50]])];
  const P = [{ id: "p", from: "C", to: "A", amount: 50, cleared: false }]; // simplified transfer; C and A had no direct debt
  const plan = autoClearPlan(T, P, { a: "C", b: "A" });
  assert.equal(plan.scope, "all"); assert.equal(plan.shares.length, 2); assert.deepEqual(plan.paymentIds, ["p"]);
  // after applying, balances empty
  const T2 = T.map(x => ({ ...x, shares: x.shares.map(s => ({ ...s, settled: true })) }));
  assert.ok([...netBalances(T2, [{ ...P[0], cleared: true }]).values()].every(v => v === 0));
});
t("involvement", () => {
  const T = [tx("1", "A", [["A", 1], ["B", 1]])];
  assert.ok(isInvolved("B", T, [])); assert.ok(!isInvolved("C", T, [])); assert.ok(isInvolved("C", [], [{ from: "C", to: "A" }]));
});
t("format", () => { assert.match(formatMoney(123456, "MYR"), /1,234\.56/); assert.match(formatMoney(5, "USD"), /0\.05/); });
console.log(`\n${n} test groups passed`);
import { pairNet } from "@/lib/split/math";
t("pairNet when creditor is net-negative overall", () => {
  // B owes A 40 directly; A owes C 100 → A overall −60, but B can still pay A 40.
  const T = [tx("1", "A", [["B", 40]]), tx("2", "C", [["A", 100]])];
  assert.equal(pairNet("B", "A", T, []), 40);
  assert.ok((netBalances(T, []).get("A") ?? 0) < 0);
});
