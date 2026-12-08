import type { Metadata, Viewport } from "next";
import "@fontsource-variable/rubik";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Kalata — Every Kwacha Counts. Every Trader Matters.", template: "%s | Kalata" },
  description:
    "Kalata helps Zambia's informal traders save for tax little by little, build a verifiable business compliance score and unlock financial opportunities.",
  applicationName: "Kalata",
  appleWebApp: { capable: true, title: "Kalata", statusBarStyle: "default" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#f8b73a", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
