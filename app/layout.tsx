import type { Metadata, Viewport } from "next";
import { AuthProvider } from "@/lib/auth-context";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Chinatown", template: "%s · Chinatown" },
  description: "Tools for our friend group: gift exchange wheel, and more soon.",
};

export const viewport: Viewport = { themeColor: "#fdf8f5" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <AuthProvider>{children}</AuthProvider>
        <Toaster />
      </body>
    </html>
  );
}
