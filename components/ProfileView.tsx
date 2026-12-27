"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import type { FullProfile, WallEntry } from "@/lib/types";
import { formatLocalTimeInZone } from "@/lib/validation";
import { PolaroidStack } from "./PolaroidStack";
import { PinnedTrackCard } from "./PinnedTrackCard";
import { SocialsRow } from "./SocialsRow";
import { WallSection } from "./WallSection";

interface ProfileViewProps {
  data: FullProfile;
  showFooter?: boolean;
  isFramedCard?: boolean;
  interactiveWall?: boolean;
  onWallEntryAdded?: (entry: WallEntry, pendingApproval: boolean) => void;
}

export function ProfileView({
  data,
  showFooter = true,
  isFramedCard = false,
  interactiveWall = true,
  onWallEntryAdded,
}: ProfileViewProps) {
  const { profile, photos, entries } = data;
  const [nowMs, setNowMs] = useState<number | undefined>(undefined);

  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const localTime = formatLocalTimeInZone(profile.timezone || "Asia/Kolkata", nowMs);
  const initials = (profile.display_name || profile.username || "?")
    .slice(0, 1)
    .toUpperCase();

  return (
    <motion.div
      data-theme={profile.theme || "obsidian"}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
      className={`mx-auto w-full max-w-[430px] bg-[var(--bg)] text-[var(--text-primary)] transition-colors duration-300 ${
        isFramedCard
          ? "rounded-2xl border border-[var(--border)] px-5 py-6 shadow-[var(--ambient-shadow)]"
          : "sm:my-8 sm:rounded-2xl sm:border sm:border-[var(--border)] sm:shadow-[var(--ambient-shadow)] px-5 py-7 sm:py-8"
      }`}
    >
      {/* 1. Living Header */}
      <header className="flex items-center gap-3.5">
        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full border border-[var(--border-strong)] bg-[var(--surface)] flex items-center justify-center">
          {profile.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={profile.display_name || profile.username}
              className={`h-full w-full object-cover ${
                profile.monochrome_mode ? "photo-mono" : "photo-natural"
              }`}
            />
          ) : (
            <span className="font-serif text-lg text-[var(--text-secondary)]">
              {initials}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2 min-w-0">
            <h1 className="truncate font-serif text-[26px] leading-none font-normal tracking-[-0.015em] text-[var(--text-primary)]">
              {profile.display_name || profile.username}
            </h1>
            <span className="shrink-0 font-mono text-[11px] text-[var(--text-muted)]">
              @{profile.username}
            </span>
          </div>

          <div className="mt-1.5 flex items-center gap-2 min-w-0">
            <span
              className="status-dot h-[6px] w-[6px] shrink-0 rounded-full bg-[var(--status-dot)]"
              aria-hidden="true"
            />
            <p className="truncate font-mono text-[11px] text-[var(--text-secondary)]">
              {profile.status_text ? profile.status_text.toLowerCase() : "online"}
              {localTime && (
                <span className="text-[var(--text-muted)]">
                  {" "}
                  · {localTime}
                </span>
              )}
            </p>
          </div>
        </div>
      </header>

      {/* 2. Tactile Polaroid Stack */}
      <div className="mt-7">
        <PolaroidStack
          photos={photos}
          monochromeMode={profile.monochrome_mode}
        />
      </div>

      {/* 3. B-Side Track Player */}
      {profile.pinned_song && (
        <div className="mt-7">
          <PinnedTrackCard song={profile.pinned_song} />
        </div>
      )}

      {/* 4. Minimal Links Row */}
      {profile.socials && Object.values(profile.socials).some(Boolean) && (
        <div className="mt-5">
          <SocialsRow socials={profile.socials} />
        </div>
      )}

      {/* 5. The Interactive Wall (Notes + Songs + Mini Doodles) */}
      <div className="mt-8">
        <WallSection
          profileId={profile.id}
          username={profile.username}
          entries={entries}
          interactive={interactiveWall}
          onEntryAdded={onWallEntryAdded}
        />
      </div>

      {/* 6. Subtle Viral Footer */}
      {showFooter && (
        <footer className="mt-9 border-t border-[var(--border)] pt-5 flex items-center justify-between">
          <Link
            href="/"
            className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
          >
            bside.in
          </Link>
          <Link
            href="/#claim"
            className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
          >
            <span>claim your own</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </footer>
      )}
    </motion.div>
  );
}
