"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { FEATURES, type Feature } from "@/lib/features";
import { AppShell } from "@/components/AppShell";
import { Skeleton } from "@/components/ui/skeleton";

const CARDS: { feature: Feature; description: string }[] = [
  { feature: "gift", description: "Spin a wheel to find out who you're buying a gift for" },
  { feature: "split", description: "Track shared costs for trips and see who owes whom" },
];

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
            {CARDS.map(({ feature, description }) => {
              const f = FEATURES[feature];
              const Icon = f.icon;
              return (
                // data-feature gives each card its own feature's colors, even on the neutral home page.
                <Link
                  key={feature}
                  href={f.href}
                  data-feature={feature}
                  className="state-layer group flex min-h-44 flex-col justify-between gap-6 rounded-lg bg-primary-container p-5 text-on-primary-container transition-shadow hover:shadow-elevation-1"
                >
                  <div className="flex size-12 items-center justify-center rounded-md bg-primary text-on-primary">
                    <Icon className="size-6" aria-hidden />
                  </div>
                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <p className="title-large">{f.label}</p>
                      <p className="body-medium opacity-80">{description}</p>
                    </div>
                    <ChevronRight className="size-6 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
