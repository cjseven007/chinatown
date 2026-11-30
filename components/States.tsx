"use client";

import type { LucideIcon } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { CircularProgress } from "@/components/ui/progress";

/** Centered spinner for whole-page loading. */
export function PageLoader({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
      <CircularProgress label={label} />
      <p className="body-medium text-on-surface-variant">{label}…</p>
    </div>
  );
}

/** Icon + headline + text (+ optional action). Used for empty, error and signed-out states. */
export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-sm flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <div className="flex size-16 items-center justify-center rounded-lg bg-secondary-container text-on-secondary-container">
        <Icon className="size-8" aria-hidden />
      </div>
      <h2 className="headline-small">{title}</h2>
      {children && <div className="body-medium text-on-surface-variant">{children}</div>}
      {action}
    </div>
  );
}

export function SignInButton({ label = "Sign in with Google" }: { label?: string }) {
  const { signIn } = useAuth();
  return <Button onClick={() => void signIn()}>{label}</Button>;
}
