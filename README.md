# Chinatown

A small app for our friend group. Features live behind the hamburger menu: a **gift exchange wheel** and **split the bill**.

**Gift exchange:** the host creates a room and shares the link. Friends sign in with Google and wait in the lobby. When the host presses **Start**, everyone spins a wheel to find out who they're buying a gift for.

**Rules the server guarantees**
- Nobody draws themselves.
- Nobody is drawn twice, even if people spin at the exact same moment (Firestore transactions).
- The session **only ends when every player has spun AND every player has been picked**. Nobody is left out.

Stack: Next.js (App Router) · shadcn/ui · Tailwind v4 · Firebase Auth + Firestore (free Spark plan) · Vercel Hobby (free).
There are no Firebase Cloud Functions (those need the paid plan). All server logic lives in Next.js API routes on Vercel and uses the Firebase Admin SDK.

---

## 1. Run it locally

```bash
npm install
cp .env.local.example .env.local   # then fill it in (step 2)
npm run dev                        # http://localhost:3000
```

## 2. Firebase setup (free)

1. Go to https://console.firebase.google.com, then **Add project**. Analytics isn't needed.
2. **Build → Authentication → Get started → Sign-in method → Google → Enable.**
3. **Build → Firestore Database → Create database** (production mode, pick a region near you, e.g. `asia-southeast1`).
4. **Firestore → Rules:** paste the contents of `firestore.rules`, then **Publish**.
5. **Project settings (gear icon) → General → Your apps → Web (`</>`)** → register the app → copy `apiKey`, `authDomain`, `projectId` and `appId` into `.env.local`.
6. **Project settings → Service accounts → Generate new private key.** Open the downloaded JSON and copy:
   - `project_id` into `FIREBASE_PROJECT_ID`
   - `client_email` into `FIREBASE_CLIENT_EMAIL`
   - `private_key` into `FIREBASE_PRIVATE_KEY` (keep the quotes and the `\n`s)
   - ⚠️ Never commit this key. `.env*` files are already in `.gitignore`.
7. Put your Google email in `ADMIN_EMAILS`. Only these accounts can create rooms.

## 3. Deploy to Vercel (free)

1. Push the project to GitHub, then on https://vercel.com: **Add New → Project → import the repo**.
2. Before deploying, add **every variable from `.env.local`** under *Environment Variables*.
   For `FIREBASE_PRIVATE_KEY`, paste the value exactly as in `.env.local`, including the `\n`s.
3. Deploy.
4. Back in Firebase: **Authentication → Settings → Authorized domains → Add domain** → `your-app.vercel.app`.
   (Without this step, Google sign-in fails on the live site.)

## 4. How to use

1. Open the menu → **My rooms** (`/wheel/host`, only visible to `ADMIN_EMAILS` accounts) → **New room**.
2. Copy or share the invite link and send it to the group chat.
3. Friends open the link (or paste it into the search bar on **Gift exchange**) and sign in. They join the lobby automatically.
4. Optional: **Lock** stops anyone new from joining. You can also remove people from the player list.
5. Press **Start**. The player list is now frozen.
6. Everyone presses **Spin!** The board appears once the last person has spun.
7. Made a mistake? **Reset room** wipes the results and goes back to the lobby.
8. Done with a room? Delete it from **My rooms** (trash icon). This also deletes every result in it.

---

## Split the bill

Shared-expense rooms for trips, housemates, dinners.

- **Rooms:** anyone signed in can create one (with a currency). Share the link (`/split/r/<id>`, opens a one-tap Join screen, also pasteable into the search bar), or invite by email from the Members tab. Email invites wait on the invitee's Split page until they accept, even if they've never used the app.
- **Members:** join any time. The owner can remove people, and people can leave, as long as they aren't part of any expense or payment. The owner can delete the room.
- **Expenses:** paid by anyone in the room, split **evenly** (leftover cents go to the first people so it always adds up) or by **exact amounts**. Only the person who added an expense can edit or delete it.
- **Settling, two ways:**
  - *Per expense:* the person who paid ticks each share as paid back, or **Settle all**.
  - *Payments:* the person who received money records "Bea paid me RM50" on the Balances tab: any amount, any time, covering many expenses. When a payment makes two people square, every expense share between them is marked settled automatically; when everyone is square, everything is.
- **Balances:** your position, **Pair by pair** (net amount between each pair) or **Fewest transfers** (the minimum number of payments to settle everyone), spending per person, and payment history.

Money is stored as integer sen/cents, never floats. The math lives in `lib/split/math.ts` and is shared by the browser and the server.

**Tests:** `npm test` runs the money math tests and a 14-step scenario against the real API routes, using an in-memory Firestore (no Firebase project needed).

## Project map

```
app/
  page.tsx                      Home: list of tools
  wheel/page.tsx                Gift exchange home: paste-a-link search bar, how it works
  wheel/host/page.tsx           My rooms (host): list, create (FAB + dialog), copy link, delete
  room/[id]/page.tsx            Suspense wrapper → components/RoomClient.tsx
  api/me                        GET  am I a host?
  api/rooms                     POST create room            (host account only)
  api/rooms/[id]                DELETE room + its players   (room host)
  api/rooms/[id]/join|leave|kick|lock|start|spin|reset      (see the comments in each file)
  split/page.tsx                Split home: search, invitations, your rooms
  split/r/[id]/page.tsx         Split room → components/split/SplitRoomClient.tsx
  api/split/...                 Split API: rooms, join/leave/remove, invites, expenses, settle, payments
components/
  AppShell.tsx                  Top app bar + navigation drawer (hamburger)
  RoomClient.tsx                Decides which room screen to show (lobby / wheel / board)
  Lobby.tsx                     Players, invite link, host bottom bar, LobbySkeleton
  SpinView.tsx, Wheel.tsx       Wheel screen + spin animation
  SpinProgress.tsx, Board.tsx, HostPanel.tsx, RoomSearch.tsx, StatusChip.tsx, States.tsx, Avatar.tsx
  ui/                           Material 3 components: button (+IconButton), card, text-field,
                                dialog, confirm-dialog, skeleton, progress, sonner (snackbar)
  split/                        Budget split screens (room tabs, expense editor, balances, members)
lib/
  split/                        Budget split: types, money math, server helpers, live hooks
  nav.ts                        ← the drawer menu. Add new features here.
  auth-context.tsx              One shared auth state (user, isHost, signIn/signOut)
  firebase-client.ts            Browser SDK (lazy, so builds never need env vars)
  firebase-admin.ts             Admin SDK (server only)
  server.ts                     Auth check, errors, shared server helpers
  api.ts                        apiPost / apiDelete with ID token + 15s timeout
  room-link.ts                  Parses pasted invite links
  use-room.ts, types.ts, utils.ts
firestore.rules                 Clients can read, nobody can write from the browser
```

## Adding a new feature

1. Create the pages, e.g. `app/myfeature/page.tsx`, wrapped in `<AppShell title="…">`.
2. Add an item to `lib/nav.ts`. It appears in the drawer.
3. Add a card for it on `app/page.tsx`.

## Design

Material 3, built on shadcn/Tailwind rather than a Material library:
- **Color:** generated with `@material/material-color-utilities` from the seed `#B83A2B`. All roles are CSS variables in `app/globals.css` (`bg-primary-container`, `text-on-surface-variant`, …).
- **Type:** Roboto (self-hosted) with the M3 type scale as utilities (`headline-small`, `body-medium`, `label-large`, …).
- **Shape and elevation:** 4/8/12/16/28px corners and three shadow levels; state layers (`state-layer` utility) give hover, focus and press feedback.
- **Components:** top app bar, modal navigation drawer, extended FAB, search bar, dialogs, snackbars, lists, chips and skeleton loaders.

## Data model

```
rooms/{roomId}
  name, adminUid, status: "lobby" | "spinning" | "done", locked
  participantCount (frozen at Start), createdAt, startedAt, finishedAt

rooms/{roomId}/participants/{uid}
  displayName, photoURL, email, joinedAt
  receiverUid   who I give to       (null = haven't spun)
  giverUid      who gives to me     (null = not picked yet)
  spunAt
```

## How the matching stays valid

Each spin runs in **one Firestore transaction**:

1. If you already spun, the server returns the same result (double clicks, refreshes and two tabs are all safe).
2. Eligible receivers = everyone not yet picked, minus you.
3. **Dead-end guard:** when only 2 people still need to spin and the other one hasn't been picked yet, you *must* pick them. Otherwise the last person could only draw themselves.
4. One receiver is picked at random (`crypto.randomInt`) and both participant docs are written.
5. `status` becomes `"done"` only if every participant has a `receiverUid` **and** a `giverUid`.

Concurrent spins that collide are retried automatically by Firestore with fresh data, so duplicates can't happen.

## Edge cases handled

| Situation | Behaviour |
|---|---|
| Double-click, two tabs, refresh mid-spin | Same result returned; button locked while spinning |
| Two people spin at the same instant | Transaction conflict → one retries → no duplicates |
| Last person would only have themselves left | Dead-end guard prevents it |
| Others spin while your wheel turns | Wheel names frozen at the moment you press Spin |
| You're the last spinner | Your wheel stays until you press "See the board" |
| Network error / 15s timeout | Wheel stops, toast shown, retrying is safe |
| Open the link after Start | "This room has already started" |
| Someone joins exactly while host presses Start | Serializable transactions: either they're in, or they're rejected |
| Kick / leave after Start | Blocked (would break the matching) |
| Player list edited by hand in the console | Spins refused until the host resets |
| Host isn't playing | Sees a live progress screen instead of a wheel |
| Host resets during / after spinning | Everyone returns to the lobby; results wiped |
| 1 slice, many slices, long names | Full-circle slice, smaller font, names truncated with "…" |
| Reduced-motion users | Short stop, no confetti |
| Broken Google profile photo | Falls back to initials |
| Room deleted while people are in it | They instantly see "This room was deleted" |
| Pasted text isn't an invite link | Search bar shows an inline error |
| Clipboard access blocked (Firefox, denied) | Snackbar asks you to paste manually |
