import type { Metadata, Viewport } from "next";
import "./globals.css";

import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: {
    default: "Isay Fried Chicken POS",
    template: "%s · Isay Fried Chicken",
  },
  description:
    "A modern, fast, and delightfully simple Point of Sale system for Isay Fried Chicken — manage orders, kitchen, inventory, and sales in real time.",
  applicationName: "Isay Fried Chicken POS",
  keywords: [
    "POS",
    "Point of Sale",
    "Isay Fried Chicken",
    "Restaurant",
    "Kitchen Display",
  ],
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#16A34A" },
    { media: "(prefers-color-scheme: dark)", color: "#14532D" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-background font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
