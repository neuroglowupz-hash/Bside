import type { Metadata, Viewport } from "next";
import { Caveat, Courier_Prime, Geist, Instrument_Serif, Pixelify_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { HOME_DESCRIPTION, HOME_TITLE, SITE_URL } from "@/lib/seo";
import "./globals.css";
import "@/styles/textures.css";
import "@/styles/base.css";
import "@/styles/profile.css";
import "@/styles/wall.css";
import "@/styles/themes.css";
import "@/styles/pages.css";
import "@/styles/app.css";
import "@/styles/clean.css";

const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-instrument", display: "block" });
const hand = Caveat({ subsets: ["latin"], variable: "--font-caveat", display: "block" });
const mono = Courier_Prime({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-courier", display: "block" });
// The app's own screens: pixel headlines and a plain face for reading.
const pixel = Pixelify_Sans({ subsets: ["latin"], variable: "--font-pixelify", display: "swap" });
const sans = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "bside",
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/icon-192.png",
  },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#c9e6ff" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${hand.variable} ${mono.variable} ${pixel.variable} ${sans.variable}`}>
      <body>
        {children}
        <div className="grain" aria-hidden="true" />
      </body>
    </html>
  );
}
