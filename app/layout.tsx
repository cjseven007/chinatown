import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans"; // self-hosted font: no Google Fonts request at build time
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "Chinatown 🏮 Gift Exchange",
  description: "Spin the wheel to find out who you're buying a gift for.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <Toaster richColors position="top-center" />
      </body>
    </html>
  );
}
