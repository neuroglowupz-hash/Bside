import type { BsideTheme } from "./types";

export const RESERVED_USERNAMES = new Set([
  "edit",
  "login",
  "signup",
  "auth",
  "api",
  "admin",
  "settings",
  "about",
  "terms",
  "privacy",
  "help",
  "support",
  "explore",
  "bside",
  "demo",
  "null",
  "undefined",
  "www",
  "mail",
  "static",
  "assets",
  "public",
  "favicon",
  "robots",
  "sitemap",
  "_next",
]);

export const THEME_OPTIONS: Array<{
  id: BsideTheme;
  name: string;
  desc: string;
  swatchBg: string;
  swatchSurface: string;
  swatchAccent: string;
  swatchBorder: string;
}> = [
  {
    id: "obsidian",
    name: "Obsidian",
    desc: "pure black · silver ink",
    swatchBg: "#070707",
    swatchSurface: "#111111",
    swatchAccent: "#F4F4F4",
    swatchBorder: "#262626",
  },
  {
    id: "darkroom",
    name: "Darkroom",
    desc: "charcoal · film amber",
    swatchBg: "#0C0A09",
    swatchSurface: "#161311",
    swatchAccent: "#D6B28D",
    swatchBorder: "#322A23",
  },
  {
    id: "archive",
    name: "Archive",
    desc: "warm paper · jet ink",
    swatchBg: "#F4F2ED",
    swatchSurface: "#EAE6DF",
    swatchAccent: "#111111",
    swatchBorder: "#D5D0C7",
  },
];

export const COMMON_TIMEZONES = [
  "Asia/Kolkata",
  "America/New_York",
  "America/Los_Angeles",
  "America/Chicago",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Asia/Singapore",
  "Asia/Dubai",
  "Australia/Sydney",
  "UTC",
];

export function isValidTheme(value: unknown): value is BsideTheme {
  return value === "obsidian" || value === "darkroom" || value === "archive";
}

export function normalizeUsername(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/^@+/, "")
    .replace(/\s+/g, "")
    .replace(/[^a-z0-9._]/g, "");
}

export function validateUsername(raw: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = normalizeUsername(raw);
  if (!normalized) {
    return { valid: false, normalized, error: "enter a username" };
  }
  if (normalized.length < 3) {
    return { valid: false, normalized, error: "at least 3 characters" };
  }
  if (normalized.length > 20) {
    return { valid: false, normalized, error: "max 20 characters" };
  }
  if (normalized.startsWith(".") || normalized.endsWith(".")) {
    return { valid: false, normalized, error: "cannot start or end with a dot" };
  }
  if (normalized.includes("..")) {
    return { valid: false, normalized, error: "no consecutive dots" };
  }
  if (!/^[a-z0-9._]{3,20}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: "lowercase letters, numbers, . or _ only",
    };
  }
  if (RESERVED_USERNAMES.has(normalized)) {
    return { valid: false, normalized, error: "this handle is reserved" };
  }
  return { valid: true, normalized };
}

const BLOCKED_WORDS = [
  "fuck",
  "shit",
  "bitch",
  "asshole",
  "cunt",
  "faggot",
  "nigger",
  "retard",
  "slut",
  "whore",
  "kys",
];

export function containsProfanity(text: string): boolean {
  const lower = text.toLowerCase();
  return BLOCKED_WORDS.some((word) => {
    const regex = new RegExp(`\\b${word}\\b`, "i");
    return regex.test(lower);
  });
}

export function safeUrl(raw?: string | null): string | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return null;
}

/**
 * Validates that a doodle path string only contains safe SVG path commands and numbers.
 * Prevents any injected markup when rendering stored finger doodles.
 */
export function sanitizeDoodlePathData(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 8000) return null;
  if (!/^[MmLlQqCcZz0-9.,\s-]+$/.test(trimmed)) return null;
  return trimmed;
}

export interface TrackEmbedInfo {
  provider: "spotify" | "youtube" | "external" | "none";
  embedUrl?: string;
  externalUrl?: string;
}

export function parseTrackEmbed(url?: string | null): TrackEmbedInfo {
  const cleaned = safeUrl(url);
  if (!cleaned) return { provider: "none" };

  try {
    const parsed = new URL(cleaned);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();

    if (host === "open.spotify.com") {
      const match = parsed.pathname.match(
        /(?:\/intl-[a-z]{2})?\/(track|album|playlist|episode)\/([a-zA-Z0-9]+)/
      );
      if (match) {
        return {
          provider: "spotify",
          embedUrl: `https://open.spotify.com/embed/${match[1]}/${match[2]}?utm_source=generator&theme=0`,
          externalUrl: cleaned,
        };
      }
      return { provider: "spotify", externalUrl: cleaned };
    }

    if (host === "youtu.be") {
      const id = parsed.pathname.replace(/^\//, "").split("/")[0];
      if (id) {
        return {
          provider: "youtube",
          embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`,
          externalUrl: cleaned,
        };
      }
    }

    if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
      const id = parsed.searchParams.get("v");
      if (id) {
        return {
          provider: "youtube",
          embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`,
          externalUrl: cleaned,
        };
      }
      const shortsMatch = parsed.pathname.match(/\/shorts\/([a-zA-Z0-9_-]+)/);
      if (shortsMatch) {
        return {
          provider: "youtube",
          embedUrl: `https://www.youtube-nocookie.com/embed/${shortsMatch[1]}?rel=0&modestbranding=1`,
          externalUrl: cleaned,
        };
      }
      return { provider: "youtube", externalUrl: cleaned };
    }

    return { provider: "external", externalUrl: cleaned };
  } catch {
    return { provider: "none" };
  }
}

export function formatRelativeTime(isoDate: string, nowMs?: number): string {
  const date = new Date(isoDate);
  if (nowMs === undefined) {
    return date
      .toLocaleDateString("en-US", { month: "short", day: "numeric" })
      .toLowerCase();
  }
  const diffMs = nowMs - date.getTime();
  const seconds = Math.max(0, Math.floor(diffMs / 1000));
  if (seconds < 45) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" }).toLowerCase();
}

export function formatLocalTimeInZone(timezone: string, nowMs?: number): string {
  if (nowMs === undefined) return "";
  try {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: timezone || "Asia/Kolkata",
    }).format(new Date(nowMs));
  } catch {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(nowMs));
  }
}
