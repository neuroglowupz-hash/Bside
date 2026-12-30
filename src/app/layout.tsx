import type { Metadata, Viewport } from "next";
import { Caveat, Courier_Prime, Instrument_Serif } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";
import "@/styles/textures.css";
import "@/styles/base.css";
import "@/styles/profile.css";
import "@/styles/wall.css";
import "@/styles/themes.css";
import "@/styles/pages.css";

const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-instrument", display: "block" });
const hand = Caveat({ subsets: ["latin"], variable: "--font-caveat", display: "block" });
const mono = Courier_Prime({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-courier", display: "block" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://mybside.in"),
  title: "bside: your nostalgic B-side",
  description: "A living digital scrapbook for your favorite memories, pinned song, and a paper wall your friends can sign.",
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f6f1e3" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${hand.variable} ${mono.variable}`}>
      <body>
        {children}
        <div className="grain" aria-hidden="true" />
      </body>
    </html>
  );
}
