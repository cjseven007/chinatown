"use client";

import Link from "next/link";
import { ChevronRight, LayoutList } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { AppShell } from "@/components/AppShell";
import { RoomSearch } from "@/components/RoomSearch";

const STEPS = [
  { title: "Join the exchange", body: "Open the invite link from your host and sign in with Google." },
  { title: "Wait in the lobby", body: "The host starts the session once everyone is in." },
  { title: "Spin", body: "You'll land on one person. Nobody gets themselves, and nobody is picked twice." },
  { title: "See the board", body: "When the last person spins, everyone sees who gives to whom." },
];

export default function WheelHome() {
  const { isHost } = useAuth();

  return (
    <AppShell title="Gift exchange" feature="gift">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 pb-12 pt-4 sm:px-6">
        <section className="flex flex-col gap-4">
          <div>
            <h2 className="headline-medium">Join an exchange</h2>
            <p className="body-medium text-on-surface-variant">Got a link in the group chat? Paste it here.</p>
          </div>
          <RoomSearch />
        </section>

        {isHost && (
          <Link
            href="/wheel/host"
            className="state-layer flex items-center gap-4 rounded-md bg-secondary-container p-4 text-on-secondary-container"
          >
            <LayoutList className="size-6 shrink-0" aria-hidden />
            <div className="flex-1">
              <p className="title-medium">Host a gift exchange</p>
              <p className="body-medium opacity-80">Create an exchange and manage your existing ones</p>
            </div>
            <ChevronRight className="size-6" aria-hidden />
          </Link>
        )}

        <section aria-labelledby="how-heading" className="flex flex-col gap-2">
          <h3 id="how-heading" className="title-small text-on-surface-variant">
            How it works
          </h3>
          <ol className="flex flex-col">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-4 py-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-container-highest title-medium text-on-surface-variant">
                  {i + 1}
                </span>
                <div>
                  <p className="title-medium">{s.title}</p>
                  <p className="body-medium text-on-surface-variant">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </AppShell>
  );
}
