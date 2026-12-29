import { getItem, setItem } from "./device";

/** Only ever turn http(s) addresses into links, so nobody can plant a script link. */
export function safeUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const value = raw.trim();
  if (!value || /\s/.test(value)) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

// A short, basic list. It stops casual swearing, not a determined person;
// the owner can still delete anything from the wall.
const BLOCKED = [
  "fuck", "fucker", "fucking", "shit", "bullshit", "bitch", "asshole", "bastard", "cunt",
  "dickhead", "motherfucker", "slut", "whore", "wanker", "prick", "chutiya", "madarchod",
  "behenchod", "bhosdike", "gandu", "randi",
];

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s" };

export function hasProfanity(text: string): boolean {
  const plain = text
    .toLowerCase()
    .replace(/[013457@$]/g, (ch) => LEET[ch])
    .replace(/(.)\1{2,}/g, "$1");
  return plain.split(/[^a-z]+/).some((word) => BLOCKED.includes(word));
}

export const COOLDOWN_SECONDS = 60;
// Kept on the device, see device.ts.

export function cooldownLeft(key: string, now = Date.now()): number {
  if (typeof window === "undefined") return 0;
  const last = Number(getItem(`bside:cooldown:${key}`) || 0);
  return Math.max(0, Math.ceil(COOLDOWN_SECONDS - (now - last) / 1000));
}

export function startCooldown(key: string) {
  setItem(`bside:cooldown:${key}`, String(Date.now()));
}
