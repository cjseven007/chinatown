// Run with: npm test   (uses an in-memory Firestore, no Firebase project needed)
import assert from "node:assert/strict";
import { store } from "@/lib/firebase-admin";
import { netBalances, pairwiseDebts } from "@/lib/split/math";
import * as createRoom from "@/app/api/split/route";
import * as roomRoute from "@/app/api/split/[id]/route";
import * as join from "@/app/api/split/[id]/join/route";
import * as leave from "@/app/api/split/[id]/leave/route";
import * as remove from "@/app/api/split/[id]/remove/route";
import * as invites from "@/app/api/split/[id]/invites/route";
import * as cancelInvite from "@/app/api/split/[id]/invites/cancel/route";
import * as respond from "@/app/api/split/invites/respond/route";
import * as txs from "@/app/api/split/[id]/transactions/route";
import * as txOne from "@/app/api/split/[id]/transactions/[tid]/route";
import * as settle from "@/app/api/split/[id]/transactions/[tid]/settle/route";
import * as pays from "@/app/api/split/[id]/payments/route";
import * as payOne from "@/app/api/split/[id]/payments/[pid]/route";

const U = {
  ali: "ali|ali@gmail.com|Ali",
  bea: "bea|bea@gmail.com|Bea",
  chen: "chen|chen.tan@gmail.com|Chen Tan",
  eve: "eve|eve@gmail.com|Eve",
  dan: "dan|dan@x.co|Dan",
};
type H = (
  req: Request,
  ctx: { params: Promise<Record<string, string>> },
) => Promise<Response>;
async function call(
  h: unknown,
  who: string,
  params: Record<string, string> = {},
  body?: unknown,
) {
  const req = new Request("http://x/api", {
    method: "POST",
    headers: {
      authorization: `Bearer ${who}`,
      "content-type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const res = await (h as H)(req, { params: Promise.resolve(params) });
  return { status: res.status, body: await res.json() };
}
let step = 0;
const ok = (msg: string) => console.log(`✓ ${++step}. ${msg}`);
const room = (id: string) =>
  store.get(`splitRooms/${id}`) as {
    memberUids: string[];
    pendingInvites: Record<string, unknown>;
  };
const ledger = (id: string) => {
  const t = [...store]
    .filter(([p]) => p.startsWith(`splitRooms/${id}/transactions/`))
    .map(([p, d]) => ({
      id: p.split("/").pop()!,
      ...(d as object),
    })) as never[];
  const p = [...store]
    .filter(([p]) => p.startsWith(`splitRooms/${id}/payments/`))
    .map(([p, d]) => ({
      id: p.split("/").pop()!,
      ...(d as object),
    })) as never[];
  return { t, p };
};

(async () => {
  // Create + join
  let r = await call(
    createRoom.POST,
    U.ali,
    {},
    { name: "Langkawi trip", currency: "MYR" },
  );
  assert.equal(r.status, 200);
  const id = r.body.roomId as string;
  const P = { id };
  assert.equal(
    (await call(createRoom.POST, U.ali, {}, { name: "x", currency: "ABC" }))
      .status,
    400,
  );
  ok("Ali creates room; bad currency rejected");

  assert.equal((await call(join.POST, U.bea, P)).status, 200);
  assert.equal((await call(join.POST, U.bea, P)).body.alreadyMember, true);
  assert.deepEqual(room(id).memberUids, ["ali", "bea"]);
  assert.equal((await call(join.POST, U.bea, { id: "nope" })).status, 404);
  ok("Bea joins by link (idempotent); unknown room → 404");

  // Invites: email with a dot must be stored as one key, not nested
  assert.equal(
    (await call(invites.POST, U.bea, P, { email: "Chen.Tan@Gmail.com" }))
      .status,
    200,
  );
  assert.ok(
    room(id).pendingInvites["chen.tan@gmail.com"],
    "dotted email stored as single key",
  );
  assert.equal(Object.keys(room(id).pendingInvites).length, 1);
  assert.equal(
    (await call(invites.POST, U.ali, P, { email: "chen.tan@gmail.com" }))
      .status,
    409,
  );
  assert.equal(
    (await call(invites.POST, U.ali, P, { email: "bea@gmail.com" })).status,
    409,
  );
  assert.equal(
    (await call(invites.POST, U.ali, P, { email: "not-an-email" })).status,
    400,
  );
  assert.equal(
    (await call(invites.POST, U.eve, P, { email: "z@z.com" })).status,
    403,
  );
  ok(
    "Bea invites chen.tan@gmail.com; duplicate / existing member / bad email / non-member rejected",
  );

  assert.equal(
    (
      await call(
        respond.POST,
        U.eve,
        {},
        { inviteId: `${id}__chen.tan@gmail.com`, accept: true },
      )
    ).status,
    403,
  );
  r = await call(
    respond.POST,
    U.chen,
    {},
    { inviteId: `${id}__chen.tan@gmail.com`, accept: true },
  );
  assert.equal(r.status, 200);
  assert.ok(room(id).memberUids.includes("chen"));
  assert.equal(Object.keys(room(id).pendingInvites).length, 0);
  assert.ok(!store.has(`splitInvites/${id}__chen.tan@gmail.com`));
  ok("Wrong person can't accept; Chen accepts → member, invite cleaned up");

  await call(invites.POST, U.bea, P, { email: "dan@x.co" });
  assert.equal(
    (await call(cancelInvite.POST, U.chen, P, { email: "dan@x.co" })).status,
    403,
  );
  assert.equal(
    (await call(cancelInvite.POST, U.ali, P, { email: "dan@x.co" })).status,
    200,
  );
  assert.equal(Object.keys(room(id).pendingInvites).length, 0);
  assert.equal(
    (
      await call(
        respond.POST,
        U.dan,
        {},
        { inviteId: `${id}__dan@x.co`, accept: true },
      )
    ).status,
    404,
  );
  ok("Cancel invite: only inviter/owner; cancelled invite can't be accepted");

  // Expenses
  const t1 = await call(txs.POST, U.ali, P, {
    title: "Hotel",
    amount: 30000,
    paidBy: "ali",
    splitMode: "even",
    date: "2026-12-01",
    shares: [
      { uid: "ali", amount: 10000 },
      { uid: "bea", amount: 10000 },
      { uid: "chen", amount: 10000 },
    ],
  });
  const t2 = await call(txs.POST, U.bea, P, {
    title: "Seafood",
    amount: 9000,
    paidBy: "bea",
    splitMode: "custom",
    date: "2026-12-02",
    shares: [
      { uid: "ali", amount: 3000 },
      { uid: "bea", amount: 0 },
      { uid: "chen", amount: 6000 },
    ],
  });
  const t3 = await call(txs.POST, U.chen, P, {
    title: "Taxi",
    amount: 4501,
    paidBy: "ali",
    splitMode: "even",
    date: "2026-12-02",
    shares: [
      { uid: "ali", amount: 2251 },
      { uid: "chen", amount: 2250 },
    ],
  });
  for (const x of [t1, t2, t3])
    assert.equal(x.status, 200, JSON.stringify(x.body));
  const bad = [
    {
      title: "",
      amount: 100,
      paidBy: "ali",
      splitMode: "even",
      date: "2026-12-01",
      shares: [{ uid: "ali", amount: 100 }],
    },
    {
      title: "x",
      amount: 100,
      paidBy: "ali",
      splitMode: "custom",
      date: "2026-12-01",
      shares: [
        { uid: "ali", amount: 60 },
        { uid: "bea", amount: 30 },
      ],
    },
    {
      title: "x",
      amount: 100,
      paidBy: "zed",
      splitMode: "even",
      date: "2026-12-01",
      shares: [{ uid: "ali", amount: 100 }],
    },
    {
      title: "x",
      amount: 100,
      paidBy: "ali",
      splitMode: "even",
      date: "2026-12-01",
      shares: [
        { uid: "ali", amount: 90 },
        { uid: "bea", amount: 10 },
      ],
    },
    {
      title: "x",
      amount: 100,
      paidBy: "ali",
      splitMode: "even",
      date: "2026-12-01",
      shares: [
        { uid: "ali", amount: 50 },
        { uid: "ali", amount: 50 },
      ],
    },
    {
      title: "x",
      amount: 10.5,
      paidBy: "ali",
      splitMode: "even",
      date: "2026-12-01",
      shares: [{ uid: "ali", amount: 10.5 }],
    },
  ];
  for (const b of bad)
    assert.equal(
      (await call(txs.POST, U.ali, P, b)).status,
      400,
      JSON.stringify(b),
    );
  assert.equal((await call(txs.POST, U.eve, P, bad[0])).status, 403);
  ok(
    "3 expenses added (even, custom, creator≠payer); 6 invalid inputs + non-member rejected",
  );

  // Only creator edits/deletes
  const edit = {
    title: "Hotel (2 nights)",
    amount: 30000,
    paidBy: "ali",
    splitMode: "even",
    date: "2026-12-01",
    shares: [
      { uid: "ali", amount: 10000 },
      { uid: "bea", amount: 10000 },
      { uid: "chen", amount: 10000 },
    ],
  };
  assert.equal(
    (await call(txOne.PUT, U.bea, { id, tid: t1.body.id }, edit)).status,
    403,
  );
  assert.equal(
    (await call(txOne.PUT, U.ali, { id, tid: t3.body.id }, edit)).status,
    403,
  ); // Ali paid t3 but Chen created it
  assert.equal(
    (await call(txOne.DELETE, U.bea, { id, tid: t1.body.id })).status,
    403,
  );
  ok(
    "Non-creators can't edit/delete (even the payer, if they didn't create it)",
  );

  // Settle: only payer
  assert.equal(
    (
      await call(
        settle.POST,
        U.bea,
        { id, tid: t1.body.id },
        { uid: "bea", settled: true },
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await call(
        settle.POST,
        U.ali,
        { id, tid: t1.body.id },
        { uid: "bea", settled: true },
      )
    ).status,
    200,
  );
  assert.equal(
    (await call(txOne.PUT, U.ali, { id, tid: t1.body.id }, edit)).status,
    200,
  );
  let t1doc = store.get(`splitRooms/${id}/transactions/${t1.body.id}`) as {
    title: string;
    shares: { uid: string; settled: boolean }[];
  };
  assert.equal(t1doc.title, "Hotel (2 nights)");
  assert.equal(t1doc.shares.find((s) => s.uid === "bea")!.settled, true);
  const edit2 = {
    ...edit,
    splitMode: "custom",
    shares: [
      { uid: "ali", amount: 10000 },
      { uid: "bea", amount: 12000 },
      { uid: "chen", amount: 8000 },
    ],
  };
  await call(txOne.PUT, U.ali, { id, tid: t1.body.id }, edit2);
  t1doc = store.get(
    `splitRooms/${id}/transactions/${t1.body.id}`,
  ) as typeof t1doc;
  assert.equal(t1doc.shares.find((s) => s.uid === "bea")!.settled, false);
  await call(txOne.PUT, U.ali, { id, tid: t1.body.id }, edit);
  await call(
    settle.POST,
    U.ali,
    { id, tid: t1.body.id },
    { uid: "bea", settled: true },
  );
  ok(
    "Only payer settles; edit keeps tick if share unchanged, resets it if the amount changed",
  );

  // Membership rules
  assert.equal((await call(remove.POST, U.ali, P, { uid: "bea" })).status, 409);
  assert.equal((await call(leave.POST, U.chen, P)).status, 409);
  assert.equal((await call(leave.POST, U.ali, P)).status, 409); // owner
  await call(join.POST, U.eve, P);
  assert.equal((await call(remove.POST, U.bea, P, { uid: "eve" })).status, 403);
  assert.equal((await call(remove.POST, U.ali, P, { uid: "eve" })).status, 200);
  assert.ok(!room(id).memberUids.includes("eve"));
  await call(join.POST, U.eve, P);
  assert.equal((await call(leave.POST, U.eve, P)).status, 200);
  ok(
    "Involved members can't leave/be removed; owner can't leave; uninvolved Eve removed + rejoins + leaves",
  );

  // Balances so far: Bea settled her hotel share.
  let L = ledger(id);
  let net = netBalances(L.t, L.p);
  // Ali: +100 (chen hotel) +22.50 (chen taxi) −30 (seafood) = 92.50 ; Bea: +30 +60 = 90 ; Chen: −100 −22.50 −60 = −182.50
  assert.equal(net.get("ali"), 9250);
  assert.equal(net.get("bea"), 9000);
  assert.equal(net.get("chen"), -18250);
  const pw = pairwiseDebts(L.t, L.p);
  assert.deepEqual(
    pw.find((d) => d.from === "chen" && d.to === "ali"),
    { from: "chen", to: "ali", amount: 12250 },
  );
  assert.deepEqual(
    pw.find((d) => d.from === "ali" && d.to === "bea"),
    { from: "ali", to: "bea", amount: 3000 },
  );
  ok(
    "Balances: Ali +92.50, Bea +90.00, Chen −182.50; Chen owes Ali 122.50, Ali owes Bea 30.00",
  );

  // Payments
  assert.equal(
    (await call(pays.POST, U.ali, P, { from: "ali", amount: 100 })).status,
    400,
  );
  assert.equal(
    (await call(pays.POST, U.ali, P, { from: "chen", amount: 99999 })).status,
    400,
  );
  assert.equal(
    (await call(pays.POST, U.chen, P, { from: "ali", amount: 100 })).status,
    409,
  ); // Ali doesn't owe Chen
  r = await call(pays.POST, U.ali, P, {
    from: "chen",
    amount: 5000,
    note: "DuitNow",
  });
  assert.equal(r.status, 200);
  assert.equal(r.body.autoCleared, "none");
  const partialId = r.body.id;
  r = await call(pays.POST, U.ali, P, { from: "chen", amount: 7250 });
  assert.equal(r.body.autoCleared, "pair", JSON.stringify(r.body));
  assert.equal(r.body.sharesSettled, 2);
  L = ledger(id);
  const chenShares = (
    L.t as { paidBy: string; shares: { uid: string; settled: boolean }[] }[]
  )
    .filter((t) => t.paidBy === "ali")
    .flatMap((t) => t.shares.filter((s) => s.uid === "chen"));
  assert.ok(chenShares.every((s) => s.settled));
  assert.ok((L.p as { cleared: boolean }[]).every((p) => p.cleared));
  assert.equal(
    (await call(payOne.DELETE, U.ali, { id, pid: partialId })).status,
    409,
  );
  ok(
    "Payment guards; Chen pays Ali 50 + 72.50 → pair square, his shares auto-settled, payments locked",
  );

  net = netBalances(L.t, L.p);
  assert.equal(net.get("chen"), -6000);
  assert.equal(net.get("bea"), 9000);
  assert.equal(net.get("ali"), -3000);
  // Fewest transfers: Chen→Bea 60 (they share a direct debt) and Ali→Bea 30. Bea records Chen's 60 + Ali's 30 → everyone square.
  r = await call(pays.POST, U.bea, P, { from: "ali", amount: 3000 });
  assert.equal(r.body.autoCleared, "pair");
  r = await call(pays.POST, U.bea, P, { from: "chen", amount: 6000 });
  assert.equal(r.body.autoCleared, "all");
  L = ledger(id);
  assert.ok([...netBalances(L.t, L.p).values()].every((v) => v === 0));
  assert.ok(
    (
      L.t as { paidBy: string; shares: { uid: string; settled: boolean }[] }[]
    ).every((t) =>
      t.shares.every((s) => s.uid === t.paidBy || s.amount === 0 || s.settled),
    ),
  );
  ok(
    "Bea records the last payments → everyone square, every share marked settled",
  );

  // Delete a non-cleared payment by the wrong person
  await call(txs.POST, U.bea, P, {
    title: "Snacks",
    amount: 1000,
    paidBy: "bea",
    splitMode: "even",
    date: "2026-12-03",
    shares: [
      { uid: "bea", amount: 500 },
      { uid: "chen", amount: 500 },
    ],
  });
  r = await call(pays.POST, U.bea, P, { from: "chen", amount: 200 });
  assert.equal(
    (await call(payOne.DELETE, U.chen, { id, pid: r.body.id })).status,
    403,
  );
  assert.equal(
    (await call(payOne.DELETE, U.bea, { id, pid: r.body.id })).status,
    200,
  );
  ok("Only the recorder deletes an un-cleared payment");

  // Delete room
  await call(invites.POST, U.ali, P, { email: "dan@x.co" });
  assert.equal((await call(roomRoute.DELETE, U.bea, P)).status, 403);
  assert.equal((await call(roomRoute.DELETE, U.ali, P)).status, 409); // still has expenses
  for (const [path, d] of [...store].filter(([p]) =>
    p.startsWith(`splitRooms/${id}/transactions/`),
  )) {
    const creator = (d as { createdBy: keyof typeof U }).createdBy;
    assert.equal(
      (
        await call(txOne.DELETE, U[creator], {
          id,
          tid: path.split("/").pop()!,
        })
      ).status,
      200,
    );
  }
  assert.equal((await call(roomRoute.DELETE, U.ali, P)).status, 200); // payments alone don't block
  assert.ok(
    ![...store.keys()].some((k) => k.includes(id)),
    "room, subcollections and invites all gone",
  );
  ok(
    "Only owner deletes, only once expenses are gone; room, payments, members and invites all removed",
  );

  console.log(`\nAll ${step} scenario steps passed`);
})().catch((e) => {
  console.error("FAILED:", e);
  process.exit(1);
});
