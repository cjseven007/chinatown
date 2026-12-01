import { Disc3, Receipt, type LucideIcon } from "lucide-react";

/**
 * The app's features. Each one has its own color palette (see [data-feature] in globals.css),
 * icon and home page. Add a new feature here, give it a palette, then add nav items in nav.ts.
 */
export type Feature = "gift" | "split";

export const FEATURES: Record<Feature, { label: string; short: string; href: string; icon: LucideIcon }> = {
  gift: { label: "Gift exchange", short: "Gifts", href: "/wheel", icon: Disc3 },
  split: { label: "Split the bill", short: "Split", href: "/split", icon: Receipt },
};
