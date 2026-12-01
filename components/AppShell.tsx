"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowLeft, LogOut, Menu, X } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { FEATURES, type Feature } from "@/lib/features";
import { NAV_RAIL, NAV_SECTIONS, type NavItem } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/Avatar";
import { Button, IconButton } from "@/components/ui/button";

type AppShellProps = {
  title: string;
  /** Which feature this page belongs to: sets its color palette and shows its name under the title. */
  feature?: Feature;
  /** Detail pages pass the parent page here: shows a back arrow instead of the menu (Material 3). */
  back?: string;
  children: React.ReactNode;
};

/**
 * Material 3 layout:
 * - phones: small top app bar + modal navigation drawer (hamburger), back arrow on detail pages
 * - desktop (lg+): permanent navigation rail on the left
 */
export function AppShell({ title, feature, back, children }: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const scrolled = useScrolled();
  const { user, signIn } = useAuth();
  const featureInfo = feature ? FEATURES[feature] : null;
  const FeatureIcon = featureInfo?.icon;

  // Put the feature on <html> too, so dialogs, the drawer and snackbars (rendered outside this
  // tree in portals) use the same palette.
  useEffect(() => {
    const root = document.documentElement;
    if (feature) root.dataset.feature = feature;
    else delete root.dataset.feature;
  }, [feature]);

  return (
    <div data-feature={feature} className="flex min-h-dvh">
      <NavRail />

      <div className="flex min-w-0 flex-1 flex-col lg:pl-20">
        <header
          className={cn(
            "sticky top-0 z-40 flex h-16 items-center gap-1 px-1 transition-colors duration-200 ease-standard",
            scrolled ? "bg-surface-container" : "bg-surface",
          )}
        >
          {back ? (
            <Link href={back} aria-label="Back" className="state-layer flex size-10 items-center justify-center rounded-full text-on-surface">
              <ArrowLeft className="size-6" aria-hidden />
            </Link>
          ) : (
            <IconButton aria-label="Open navigation" onClick={() => setDrawerOpen(true)} className="lg:hidden">
              <Menu />
            </IconButton>
          )}

          <div className={cn("min-w-0 flex-1 px-1", !back && "lg:pl-4")}>
            <h1 className="title-large truncate">{title}</h1>
            {featureInfo && FeatureIcon && featureInfo.label !== title && (
              <p className="label-medium -mt-0.5 flex items-center gap-1 text-primary">
                <FeatureIcon className="size-3.5" aria-hidden />
                {featureInfo.label}
              </p>
            )}
          </div>

          {user ? (
            <button type="button" onClick={() => setDrawerOpen(true)} aria-label="Account and navigation" className="state-layer mr-1 rounded-full p-1">
              <Avatar name={user.displayName ?? user.email ?? "?"} src={user.photoURL} className="size-8 label-medium" />
            </button>
          ) : (
            <Button variant="text" className="mr-1" onClick={() => void signIn()}>
              Sign in
            </Button>
          )}
        </header>

        <main className="flex flex-1 flex-col">{children}</main>
      </div>

      <NavDrawer open={drawerOpen} onOpenChange={setDrawerOpen} />
    </div>
  );
}

/** Material 3 navigation rail: always visible on large screens. Each item uses its feature's color. */
function NavRail() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="fixed inset-y-0 left-0 z-40 hidden w-20 flex-col items-center gap-3 bg-surface pt-6 lg:flex">
      <Link href="/" className="mb-4 title-medium text-on-surface" aria-label="Chinatown home">
        <span aria-hidden className="flex size-12 items-center justify-center rounded-lg bg-surface-container-highest headline-small">
          C
        </span>
      </Link>
      {NAV_RAIL.map((item) => (
        <RailItem key={item.href} item={item} active={isItemActive(item, pathname)} />
      ))}
    </nav>
  );
}

function RailItem({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      data-feature={item.feature}
      aria-current={active ? "page" : undefined}
      className="group flex w-20 flex-col items-center gap-1 py-1"
    >
      <span
        className={cn(
          "state-layer flex h-8 w-14 items-center justify-center rounded-full transition-colors",
          active ? "bg-secondary-container text-on-secondary-container" : "text-on-surface-variant",
        )}
      >
        <Icon className="size-6" aria-hidden />
      </span>
      <span className={cn("label-medium", active ? "text-on-surface" : "text-on-surface-variant")}>{item.label}</span>
    </Link>
  );
}

const isItemActive = (item: NavItem, pathname: string) => (item.isActive ? item.isActive(pathname) : pathname === item.href);

function NavDrawer({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const pathname = usePathname();
  const { user, isHost, signIn, signOut } = useAuth();

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-scrim/32 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
        <DialogPrimitive.Content
          className={cn(
            "fixed inset-y-0 left-0 z-50 flex w-[360px] max-w-[85vw] flex-col rounded-r-lg bg-surface-container-low px-3 py-3 shadow-elevation-1 outline-none",
            "data-[state=open]:animate-in data-[state=open]:slide-in-from-left data-[state=open]:duration-300 data-[state=open]:ease-emphasized-decelerate",
            "data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left data-[state=closed]:duration-200 data-[state=closed]:ease-emphasized-accelerate",
          )}
        >
          <div className="flex items-center justify-between py-2 pl-4">
            <DialogPrimitive.Title className="title-medium">Chinatown</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">App navigation</DialogPrimitive.Description>
            <DialogPrimitive.Close asChild>
              <IconButton aria-label="Close navigation">
                <X />
              </IconButton>
            </DialogPrimitive.Close>
          </div>

          <nav className="flex flex-1 flex-col overflow-y-auto" aria-label="Main">
            {NAV_SECTIONS.map((section, i) => {
              const items = section.items.filter((item) => !item.hostOnly || isHost);
              if (items.length === 0) return null;
              const SectionIcon = section.feature ? FEATURES[section.feature].icon : null;
              return (
                <div key={section.title ?? i} data-feature={section.feature}>
                  {i > 0 && <div className="mx-4 my-2 h-px bg-outline-variant" />}
                  {section.title && (
                    <p className="title-small flex items-center gap-2 px-4 pb-2 pt-3 text-primary">
                      {SectionIcon && <SectionIcon className="size-4" aria-hidden />}
                      {section.title}
                    </p>
                  )}
                  <ul className="flex flex-col">
                    {items.map((item) => {
                      const active = isItemActive(item, pathname);
                      const Icon = item.icon;
                      const inner = (
                        <>
                          <Icon className="size-6" aria-hidden />
                          <span className="flex-1">{item.label}</span>
                          {item.soon && <span className="label-small rounded-xs bg-tertiary-container px-2 py-0.5 text-on-tertiary-container">Soon</span>}
                        </>
                      );
                      const base = "flex h-14 items-center gap-3 rounded-full px-4 label-large";
                      return (
                        <li key={item.href}>
                          {item.soon ? (
                            <div aria-disabled className={cn(base, "text-on-surface/38")}>
                              {inner}
                            </div>
                          ) : (
                            <Link
                              href={item.href}
                              onClick={() => onOpenChange(false)}
                              aria-current={active ? "page" : undefined}
                              className={cn(
                                base,
                                "state-layer",
                                active ? "bg-secondary-container text-on-secondary-container" : "text-on-surface-variant",
                              )}
                            >
                              {inner}
                            </Link>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </nav>

          <div className="mx-4 my-2 h-px bg-outline-variant" />
          {user ? (
            <div className="flex items-center gap-3 px-4 py-2">
              <Avatar name={user.displayName ?? user.email ?? "?"} src={user.photoURL} />
              <div className="min-w-0 flex-1">
                <p className="title-small truncate">{user.displayName}</p>
                <p className="body-small truncate text-on-surface-variant">{user.email}</p>
              </div>
              <IconButton
                aria-label="Sign out"
                title="Sign out"
                onClick={() => {
                  onOpenChange(false);
                  void signOut();
                }}
              >
                <LogOut />
              </IconButton>
            </div>
          ) : (
            <div className="px-4 py-2">
              <Button className="w-full" onClick={() => void signIn()}>
                Sign in with Google
              </Button>
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** true once the page has scrolled (top app bar switches to the "on scroll" container color). */
function useScrolled() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 0);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return scrolled;
}
