"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Disc3, MessageSquare, PenTool, Pin, Send } from "lucide-react";
import type { WallEntry, WallEntryType } from "@/lib/types";
import {
  createWallEntry,
  getWallCooldownRemaining,
  markWallPosted,
} from "@/lib/data";
import {
  containsProfanity,
  formatRelativeTime,
  safeUrl,
  sanitizeDoodlePathData,
} from "@/lib/validation";
import { DoodlePad } from "./DoodlePad";

interface WallSectionProps {
  profileId: string;
  username: string;
  entries: WallEntry[];
  onEntryAdded?: (entry: WallEntry, pendingApproval: boolean) => void;
  interactive?: boolean;
}

export function WallSection({
  profileId,
  username,
  entries,
  onEntryAdded,
  interactive = true,
}: WallSectionProps) {
  const [localEntries, setLocalEntries] = useState<WallEntry[]>(entries);
  const [entryType, setEntryType] = useState<WallEntryType>("note");
  const [content, setContent] = useState("");
  const [songUrl, setSongUrl] = useState("");
  const [doodleSvg, setDoodleSvg] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [nowMs, setNowMs] = useState<number | undefined>(undefined);

  useEffect(() => {
    setLocalEntries(entries);
  }, [entries]);

  useEffect(() => {
    setCooldown(getWallCooldownRemaining(username));
    setNowMs(Date.now());
    const tick = window.setInterval(() => setNowMs(Date.now()), 60000);
    return () => window.clearInterval(tick);
  }, [username]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const sortedEntries = [...localEntries].sort((a, b) => {
    if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  async function resolveSongFromUrlIfNeeded(rawInput: string): Promise<{
    title: string;
    url: string | null;
  }> {
    const trimmed = rawInput.trim();
    const detectedUrl = safeUrl(trimmed);
    const isLikelyTrackLink =
      detectedUrl &&
      /(open\.spotify\.com|youtube\.com|youtu\.be|music\.youtube\.com)/i.test(detectedUrl);

    if (!isLikelyTrackLink) {
      return { title: trimmed, url: safeUrl(songUrl) };
    }

    try {
      const res = await fetch(`/api/oembed?url=${encodeURIComponent(detectedUrl)}`);
      if (res.ok) {
        const meta = (await res.json()) as { title?: string; artist?: string; url?: string };
        const combined = [meta.title, meta.artist].filter(Boolean).join(" - ");
        return { title: combined || trimmed, url: meta.url || detectedUrl };
      }
    } catch {
      // Fallback below
    }
    return { title: trimmed, url: detectedUrl };
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const remaining = getWallCooldownRemaining(username);
    if (remaining > 0) {
      setCooldown(remaining);
      setFeedback({
        kind: "error",
        text: `wait ${remaining}s before signing again.`,
      });
      return;
    }

    if (entryType === "doodle") {
      if (!sanitizeDoodlePathData(doodleSvg)) {
        setFeedback({ kind: "error", text: "draw a mark first." });
        return;
      }
    } else if (!content.trim()) {
      setFeedback({
        kind: "error",
        text:
          entryType === "song"
            ? "paste a track link or write Song - Artist."
            : "leave a short note first.",
      });
      return;
    }

    if (containsProfanity(content) || containsProfanity(authorName)) {
      setFeedback({
        kind: "error",
        text: "keep it kind — blocked by filter.",
      });
      return;
    }

    setSubmitting(true);
    try {
      let finalContent = content.trim();
      let finalSongUrl: string | null = null;

      if (entryType === "song") {
        const resolved = await resolveSongFromUrlIfNeeded(finalContent);
        finalContent = resolved.title.slice(0, 200);
        finalSongUrl = resolved.url;
      }

      const result = await createWallEntry({
        profileId,
        username,
        authorName: authorName.trim() || "anon",
        entryType,
        content: entryType === "doodle" ? "" : finalContent,
        songUrl: finalSongUrl,
        doodleSvg: entryType === "doodle" ? doodleSvg : null,
      });

      if (result.error || !result.entry) {
        setFeedback({
          kind: "error",
          text: result.error || "could not post right now.",
        });
        return;
      }

      markWallPosted(username);
      setCooldown(60);
      setContent("");
      setSongUrl("");
      setDoodleSvg("");

      if (!result.pendingApproval) {
        setLocalEntries((prev) => [result.entry!, ...prev]);
        setFeedback({ kind: "success", text: "mark added to the wall." });
      } else {
        setFeedback({
          kind: "success",
          text: "sent — waiting for approval.",
        });
      }

      onEntryAdded?.(result.entry, result.pendingApproval);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section aria-label="The Wall" id="wall" className="w-full">
      {/* Header label + count */}
      <div className="mb-3 flex items-center justify-between px-0.5">
        <div className="flex items-center gap-2">
          <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]">
            the wall
          </h2>
          <span className="h-[3px] w-[3px] rounded-full bg-[var(--border-strong)]" />
          <span className="font-mono text-[11px] uppercase tabular-nums tracking-[0.06em] text-[var(--text-secondary)]">
            {sortedEntries.length}{" "}
            {sortedEntries.length === 1 ? "signature" : "signatures"}
          </span>
        </div>
      </div>

      {/* Hairline Wall Container */}
      <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
        {/* Feed */}
        <div className="divide-y divide-[var(--border)]">
          {sortedEntries.length === 0 ? (
            <div className="px-4 py-9 text-center">
              <p className="font-mono text-[11px] text-[var(--text-muted)]">
                the wall is blank — leave the first mark.
              </p>
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {sortedEntries.map((entry) => {
                const safeDoodle =
                  entry.entry_type === "doodle"
                    ? sanitizeDoodlePathData(entry.doodle_svg)
                    : null;
                const safeSongHref = safeUrl(entry.song_url);

                return (
                  <motion.article
                    key={entry.id}
                    layout
                    initial={{ opacity: 0, y: -5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                    className="px-4 py-3.5"
                  >
                    {entry.entry_type === "doodle" && safeDoodle ? (
                      <div className="rounded-lg border border-[var(--border)] bg-[var(--doodle-bg)] px-2 py-1.5">
                        <svg
                          viewBox="0 0 240 90"
                          aria-label={`Doodle by ${entry.author_name}`}
                          className="block h-[64px] w-full"
                        >
                          <path
                            d={safeDoodle}
                            fill="none"
                            stroke="var(--doodle-stroke)"
                            strokeWidth="2.1"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>
                    ) : entry.entry_type === "song" ? (
                      <div className="flex items-center justify-between gap-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <Disc3
                            className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]"
                            strokeWidth={1.6}
                          />
                          <p className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                            {entry.content}
                          </p>
                        </div>
                        {safeSongHref && (
                          <a
                            href={safeSongHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${entry.content}`}
                            className="shrink-0 text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
                          >
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    ) : (
                      <p className="text-[13.5px] leading-[1.48] text-[var(--text-primary)] break-words">
                        {entry.content}
                      </p>
                    )}

                    <div className="mt-2 flex items-center justify-between gap-2 font-mono text-[10.5px] text-[var(--text-muted)]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="truncate text-[var(--text-secondary)]">
                          — {entry.author_name}
                        </span>
                        {entry.is_pinned && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-0.5 uppercase tracking-[0.06em] text-[var(--text-primary)]">
                              <Pin className="h-2.5 w-2.5" />
                              pinned
                            </span>
                          </>
                        )}
                      </div>
                      <span className="shrink-0 tabular-nums">
                        {formatRelativeTime(entry.created_at, nowMs)}
                      </span>
                    </div>
                  </motion.article>
                );
              })}
            </AnimatePresence>
          )}
        </div>

        {/* Zero-login Visitor Input Bar (Note / Song / Doodle) */}
        {interactive && (
          <form
            onSubmit={handleSubmit}
            className="border-t border-[var(--border)] bg-[var(--surface-subtle)] p-3"
          >
            {/* Segmented Mode Toggle */}
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface)] p-0.5">
                {(
                  [
                    { id: "note", label: "Note", icon: MessageSquare },
                    { id: "song", label: "Song", icon: Disc3 },
                    { id: "doodle", label: "Doodle", icon: PenTool },
                  ] as const
                ).map(({ id, label, icon: Icon }) => {
                  const active = entryType === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setEntryType(id);
                        setFeedback(null);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.06em] transition cursor-pointer ${
                        active
                          ? "bg-[var(--accent)] text-[var(--accent-ink)] font-medium"
                          : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      {label}
                    </button>
                  );
                })}
              </div>

              {entryType !== "doodle" && (
                <span className="font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
                  {content.length}/{entryType === "note" ? 140 : 200}
                </span>
              )}
            </div>

            {entryType === "doodle" ? (
              <DoodlePad value={doodleSvg} onChange={setDoodleSvg} />
            ) : entryType === "song" ? (
              <div className="space-y-2">
                <input
                  type="text"
                  value={content}
                  onChange={(e) => setContent(e.target.value.slice(0, 200))}
                  maxLength={200}
                  placeholder="Paste Spotify/YT link or Song - Artist"
                  aria-label="Song recommendation"
                  className="h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-strong)] focus:outline-none"
                />
                <input
                  type="url"
                  value={songUrl}
                  onChange={(e) => setSongUrl(e.target.value)}
                  placeholder="optional link (https://...)"
                  aria-label="Optional song URL"
                  className="h-8 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-strong)] focus:outline-none"
                />
              </div>
            ) : (
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value.slice(0, 140))}
                rows={2}
                maxLength={140}
                placeholder="leave a short note on the wall..."
                aria-label="Wall note"
                className="w-full resize-none rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-strong)] focus:outline-none"
              />
            )}

            {/* Optional name + Post button */}
            <div className="mt-2 flex items-center gap-2">
              <input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value.slice(0, 24))}
                maxLength={24}
                placeholder="name (anon)"
                aria-label="Your name"
                className="h-[34px] min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-strong)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting || cooldown > 0}
                className="inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 text-[12px] font-medium text-[var(--accent-ink)] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer"
              >
                {cooldown > 0 ? (
                  <span className="font-mono text-[11px] tabular-nums">{cooldown}s</span>
                ) : (
                  <>
                    <span>{submitting ? "..." : "Post"}</span>
                    <Send className="h-3 w-3" />
                  </>
                )}
              </button>
            </div>

            {feedback && (
              <p
                role="status"
                className="mt-2 font-mono text-[10.5px] text-[var(--text-secondary)]"
              >
                {feedback.text}
              </p>
            )}
          </form>
        )}
      </div>
    </section>
  );
}
