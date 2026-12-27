import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#070707",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  title: "bside — Your personal B-side.",
  description:
    "A tactile black scrapbook for your photos, favorite track, and a live wall your friends can sign.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://bside.in"),
  openGraph: {
    title: "bside — Your personal B-side.",
    description:
      "A tactile black scrapbook for your photos, favorite track, and a live wall your friends can sign.",
    siteName: "bside.in",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "bside — Your personal B-side.",
    description:
      "A tactile black scrapbook for your photos, favorite track, and a live wall your friends can sign.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="obsidian"
      className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable}`}
    >
      <body className="min-h-dvh bg-[var(--bg)] text-[var(--text-primary)] antialiased font-sans">
        <div className="film-grain" aria-hidden="true" />
        <div className="relative z-10 min-h-dvh flex flex-col">{children}</div>
      </body>
    </html>
  );
}
