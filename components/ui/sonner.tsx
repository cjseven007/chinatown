"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";

/** Toasts styled as Material 3 snackbars: inverse surface, 4dp corners, bottom of the screen. */
const Toaster = (props: ToasterProps) => (
  <Sonner
    position="bottom-center"
    toastOptions={{
      unstyled: true,
      classNames: {
        toast:
          "flex w-full min-h-12 items-center gap-3 rounded-xs bg-inverse-surface px-4 py-3 text-inverse-on-surface shadow-elevation-3 body-medium sm:min-w-[344px]",
        title: "body-medium",
        description: "body-small opacity-80",
        actionButton: "ml-auto label-large text-inverse-primary",
        icon: "hidden",
      },
    }}
    {...props}
  />
);

export { Toaster };
