"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Pause, Play } from "lucide-react";
import type { PinnedSong } from "@/lib/types";
import { parseTrackEmbed } from "@/lib/validation";

interface PinnedTrackCardProps {
  song: PinnedSong | null;
}

const BAR_DELAYS = ["0ms", "180ms", "340ms", "110ms", "260ms"];
const BAR_HEIGHTS = ["9px", "16px", "12px", "18px", "8px"];

export function PinnedTrackCard({ song }: PinnedTrackCardProps) {
  const [expanded, setExpanded] = useState(false);

  if (!song || (!song.title?.trim() && !song.url?.trim())) {
    return null;
  }

  const embed = parseTrackEmbed(song.url);
  const canEmbed = Boolean(embed.embedUrl);
  const title = song.title?.trim() || "Untitled track";
  const artist = song.artist?.trim() || "unknown artist";

  return (
    <section aria-label="B-side pinned track" className="w-full">
      <div className="mb-2 flex items-center justify-between px-0.5">
        <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
          b-side track
        </span>
        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
          {embed.provider === "spotify"
            ? "spotify"
            : embed.provider === "youtube"
              ? "youtube"
              : "on repeat"}
        </span>
      </div>

      <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] transition-colors duration-200 hover:border-[var(--border-strong)]">
        <div className="flex items-center gap-3.5 p-3">
          {/* Album sleeve + peeking spinning vinyl disc */}
          <div className="relative flex h-12 w-[66px] shrink-0 items-center">
            {/* Spinning vinyl disc */}
            <div
              aria-hidden="true"
              className={`absolute left-[22px] h-11 w-11 rounded-full border border-[var(--vinyl-ring)] bg-[var(--vinyl-disc)] shadow-inner ${
                expanded ? "vinyl-spin-slow" : "vinyl-spin-slow"
              }`}
              style={{
                backgroundImage:
                  "repeating-radial-gradient(circle at center, transparent 0px, transparent 3px, rgba(255,255,255,0.05) 4px)",
              }}
            >
              <div className="absolute left-1/2 top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[var(--vinyl-ring)] bg-[var(--surface-elevated)]" />
              <div className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--text-secondary)]" />
            </div>

            {/* Album cover sleeve */}
            <div className="relative z-10 h-12 w-12 overflow-hidden rounded-[6px] border border-[var(--border)] bg-[var(--surface-subtle)] flex items-center justify-center">
              {song.cover_url ? (
                <img
                  src={song.cover_url}
                  alt={`${title} cover`}
                  className="h-full w-full object-cover photo-mono"
                />
              ) : (
                <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  LP
                </span>
              )}
            </div>
          </div>

          {/* Track details + monochrome equalizer */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate text-[13.5px] font-medium tracking-[-0.02em] text-[var(--text-primary)]">
                {title}
              </p>
              <div
                className="flex h-3.5 items-end gap-[2px] shrink-0"
                aria-hidden="true"
              >
                {BAR_DELAYS.map((delay, i) => (
                  <span
                    key={delay}
                    className="eq-bar w-[2px] rounded-full bg-[var(--text-secondary)]"
                    style={{
                      height: BAR_HEIGHTS[i],
                      animationDelay: delay,
                      opacity: expanded ? 1 : 0.72,
                    }}
                  />
                ))}
              </div>
            </div>
            <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--text-muted)]">
              {artist.toLowerCase()}
            </p>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            {canEmbed && (
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                aria-label={expanded ? "Hide player preview" : "Preview track"}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)] transition hover:opacity-90 cursor-pointer"
              >
                {expanded ? (
                  <Pause className="h-3.5 w-3.5 fill-current" />
                ) : (
                  <Play className="h-3.5 w-3.5 translate-x-[0.5px] fill-current" />
                )}
              </button>
            )}

            {embed.externalUrl && (
              <a
                href={embed.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open ${title}`}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* Inline monochrome embed drawer */}
        <AnimatePresence initial={false}>
          {expanded && canEmbed && embed.embedUrl && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden border-t border-[var(--border)] bg-[#0a0a0a]"
            >
              {embed.provider === "spotify" ? (
                <iframe
                  src={embed.embedUrl}
                  title={`${title} by ${artist}`}
                  width="100%"
                  height="80"
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  loading="lazy"
                  className="block w-full border-0 grayscale contrast-110"
                />
              ) : (
                <div className="aspect-video w-full">
                  <iframe
                    src={embed.embedUrl}
                    title={`${title} by ${artist}`}
                    width="100%"
                    height="100%"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    loading="lazy"
                    className="block h-full w-full border-0 grayscale contrast-110"
                  />
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
