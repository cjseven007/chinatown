import { Disc3, House, LayoutList, Receipt, type LucideIcon } from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Only shown to accounts listed in ADMIN_EMAILS. */
  hostOnly?: boolean;
  /** Shown greyed out with a "Soon" label, not clickable. */
  soon?: boolean;
  /** Which paths highlight this item. Defaults to an exact match. */
  isActive?: (pathname: string) => boolean;
};

export type NavSection = { title?: string; items: NavItem[] };

/**
 * The navigation drawer is built from this list.
 * To add a feature (e.g. budget splitting): create its pages, then add an item here.
 */
export const NAV_SECTIONS: NavSection[] = [
  {
    items: [{ href: "/", label: "Home", icon: House }],
  },
  {
    title: "Gift exchange",
    items: [
      {
        href: "/wheel",
        label: "Spin the wheel",
        icon: Disc3,
        isActive: (p) => p === "/wheel" || p.startsWith("/room/"),
      },
      { href: "/wheel/host", label: "My rooms", icon: LayoutList, hostOnly: true },
    ],
  },
  {
    title: "Budget",
    items: [
      {
        href: "/split",
        label: "Split the bill",
        icon: Receipt,
        isActive: (p) => p === "/split" || p.startsWith("/split/"),
      },
    ],
  },
];
