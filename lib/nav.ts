import { House, LayoutList, type LucideIcon } from "lucide-react";
import { FEATURES, type Feature } from "@/lib/features";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Colors the item with that feature's palette. */
  feature?: Feature;
  /** Only shown to accounts listed in ADMIN_EMAILS. */
  hostOnly?: boolean;
  /** Shown greyed out with a "Soon" label, not clickable. */
  soon?: boolean;
  /** Which paths highlight this item. Defaults to an exact match. */
  isActive?: (pathname: string) => boolean;
};

export type NavSection = { title?: string; feature?: Feature; items: NavItem[] };

const giftPaths = (p: string) => p === "/wheel" || p.startsWith("/room/");
const splitPaths = (p: string) => p === "/split" || p.startsWith("/split/");

/**
 * The navigation drawer (phones) is built from this list.
 * To add a feature: create its pages, add it to lib/features.ts, then add a section here.
 */
export const NAV_SECTIONS: NavSection[] = [
  {
    items: [{ href: "/", label: "Home", icon: House }],
  },
  {
    title: FEATURES.gift.label,
    feature: "gift",
    items: [
      { href: "/wheel", label: "Join an exchange", icon: FEATURES.gift.icon, feature: "gift", isActive: giftPaths },
      { href: "/wheel/host", label: "My exchanges", icon: LayoutList, feature: "gift", hostOnly: true },
    ],
  },
  {
    title: FEATURES.split.label,
    feature: "split",
    items: [{ href: "/split", label: "My groups", icon: FEATURES.split.icon, feature: "split", isActive: splitPaths }],
  },
];

/** Top-level destinations for the navigation rail (desktop). */
export const NAV_RAIL: NavItem[] = [
  { href: "/", label: "Home", icon: House },
  {
    href: FEATURES.gift.href,
    label: FEATURES.gift.short,
    icon: FEATURES.gift.icon,
    feature: "gift",
    isActive: (p) => giftPaths(p) || p === "/wheel/host",
  },
  { href: FEATURES.split.href, label: FEATURES.split.short, icon: FEATURES.split.icon, feature: "split", isActive: splitPaths },
];
