"use client";

import React from "react";
import { Globe } from "lucide-react";
import type { SocialLinks } from "@/lib/types";
import { safeUrl } from "@/lib/validation";

interface SocialsRowProps {
  socials: SocialLinks;
}

function InstagramIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

function SpotifyIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <path d="M8 14.5c2.5-1 5.5-.8 7.8.4" />
      <path d="M7.2 11.6c3.2-1.2 7-.9 9.8.6" />
      <path d="M6.6 8.6c3.9-1.3 8.5-.9 11.6.9" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg width="12.5" height="12.5" viewBox="0 0 24 24" fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function YoutubeIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
      <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" fill="currentColor" stroke="none" />
    </svg>
  );
}

function LetterboxdIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <circle cx="7" cy="12" r="3.4" />
      <circle cx="12" cy="12" r="3.4" />
      <circle cx="17" cy="12" r="3.4" />
    </svg>
  );
}

const ITEMS: Array<{
  key: keyof SocialLinks;
  label: string;
  renderIcon: () => React.ReactNode;
}> = [
  { key: "instagram", label: "Instagram", renderIcon: () => <InstagramIcon /> },
  { key: "spotify", label: "Spotify", renderIcon: () => <SpotifyIcon /> },
  { key: "x", label: "X", renderIcon: () => <XIcon /> },
  { key: "youtube", label: "YouTube", renderIcon: () => <YoutubeIcon /> },
  { key: "letterboxd", label: "Letterboxd", renderIcon: () => <LetterboxdIcon /> },
  { key: "custom", label: "Website", renderIcon: () => <Globe className="w-3.5 h-3.5 stroke-[1.7]" /> },
];

export function SocialsRow({ socials }: SocialsRowProps) {
  const active = ITEMS.map((item) => ({
    ...item,
    href: safeUrl(socials?.[item.key]),
  })).filter((item) => Boolean(item.href));

  if (active.length === 0) return null;

  return (
    <nav aria-label="Social links" className="flex items-center justify-center gap-1.5 flex-wrap">
      {active.map((item) => (
        <a
          key={item.key}
          href={item.href!}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={item.label}
          title={item.label}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
        >
          {item.renderIcon()}
        </a>
      ))}
    </nav>
  );
}
