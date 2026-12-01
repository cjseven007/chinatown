"use client";

import Link from "next/link";
import { ChevronRight, Disc3, Receipt } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { AppShell } from "@/components/AppShell";
import { Skeleton } from "@/components/ui/skeleton";

export default function Home() {
  const { user, loading } = useAuth();
  const firstName = user?.displayName?.split(" ")[0];

  return (
    <AppShell title="Chinatown">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 pb-12 pt-4 sm:px-6">
        <section className="flex flex-col gap-2">
          {loading ? (
            <Skeleton className="h-11 w-56" />
          ) : (
            <h2 className="display-small">{firstName ? `Hi, ${firstName}` : "Welcome"}</h2>
          )}
          <p className="body-large text-on-surface-variant">Small tools for our friend group.</p>
        </section>

        <section aria-labelledby="tools-heading" className="flex flex-col gap-3">
          <h3 id="tools-heading" className="title-small text-on-surface-variant">
            Tools
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Link
              href="/wheel"
              className="state-layer group flex min-h-40 flex-col justify-between gap-6 rounded-md bg-primary-container p-4 text-on-primary-container transition-shadow hover:shadow-elevation-1"
            >
              <div className="flex size-12 items-center justify-center rounded-md bg-primary text-on-primary">
                <Disc3 className="size-6" aria-hidden />
              </div>
              <div className="flex items-end justify-between gap-2">
                <div>
                  <p className="title-large">Gift exchange</p>
                  <p className="body-medium opacity-80">Spin to find out who you&apos;re buying for</p>
                </div>
                <ChevronRight className="size-6 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </div>
            </Link>

            <Link
              href="/split"
              className="state-layer group flex min-h-40 flex-col justify-between gap-6 rounded-md bg-tertiary-container p-4 text-on-tertiary-container transition-shadow hover:shadow-elevation-1"
            >
              <div className="flex size-12 items-center justify-center rounded-md bg-tertiary text-on-tertiary">
                <Receipt className="size-6" aria-hidden />
              </div>
              <div className="flex items-end justify-between gap-2">
                <div>
                  <p className="title-large">Split the bill</p>
                  <p className="body-medium opacity-80">Track shared costs and see who owes whom</p>
                </div>
                <ChevronRight className="size-6 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </div>
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
