/**
 * The big buttons on a page. A button is only a name and an address; its kind,
 * icon and small print are all read from the address, so there is nothing to fill in.
 */
import { safeUrl } from "./safety";
import type { LinkItem, Profile } from "./types";

export const MAX_LINKS = 50;

/** Stands in where a service has no logo of its own. */
export type IconName = "globe" | "bubble" | "phone" | "mail" | "pin" | "wallet" | "heart" | "bag" | "calendar";
export type Tone = "blue" | "violet" | "red" | "teal" | "green" | "gold" | "coral" | "slate";

interface Kind {
  /** What the button is called until you rename it. */
  title: string;
  icon: IconName;
  tone: Tone;
  /** Hosts that mean this kind, without "www.". */
  hosts?: string[];
}

const KINDS = {
  instagram: { title: "Instagram", icon: "globe", tone: "violet", hosts: ["instagram.com"] },
  youtube: { title: "YouTube", icon: "globe", tone: "red", hosts: ["youtube.com", "youtu.be", "m.youtube.com"] },
  tiktok: { title: "TikTok", icon: "globe", tone: "slate", hosts: ["tiktok.com", "vm.tiktok.com"] },
  twitch: { title: "Twitch", icon: "globe", tone: "violet", hosts: ["twitch.tv"] },
  snapchat: { title: "Snapchat", icon: "globe", tone: "gold", hosts: ["snapchat.com"] },
  pinterest: { title: "Pinterest", icon: "globe", tone: "red", hosts: ["pinterest.com", "pin.it"] },
  x: { title: "X", icon: "globe", tone: "slate", hosts: ["x.com", "twitter.com"] },
  threads: { title: "Threads", icon: "globe", tone: "slate", hosts: ["threads.net", "threads.com"] },
  facebook: { title: "Facebook", icon: "globe", tone: "blue", hosts: ["facebook.com", "fb.com", "fb.me"] },
  linkedin: { title: "LinkedIn", icon: "globe", tone: "blue", hosts: ["linkedin.com"] },
  reddit: { title: "Reddit", icon: "globe", tone: "coral", hosts: ["reddit.com"] },
  github: { title: "GitHub", icon: "globe", tone: "slate", hosts: ["github.com"] },
  spotify: { title: "Spotify", icon: "globe", tone: "green", hosts: ["open.spotify.com"] },
  applemusic: { title: "Apple Music", icon: "globe", tone: "red", hosts: ["music.apple.com"] },
  soundcloud: { title: "SoundCloud", icon: "globe", tone: "coral", hosts: ["soundcloud.com"] },
  letterboxd: { title: "Letterboxd", icon: "globe", tone: "teal", hosts: ["letterboxd.com", "boxd.it"] },
  medium: { title: "Medium", icon: "globe", tone: "slate", hosts: ["medium.com"] },
  substack: { title: "Substack", icon: "globe", tone: "coral", hosts: ["substack.com"] },
  behance: { title: "Behance", icon: "globe", tone: "blue", hosts: ["behance.net"] },
  dribbble: { title: "Dribbble", icon: "globe", tone: "violet", hosts: ["dribbble.com"] },
  whatsapp: { title: "Chat on WhatsApp", icon: "bubble", tone: "green", hosts: ["wa.me", "api.whatsapp.com", "chat.whatsapp.com", "whatsapp.com"] },
  telegram: { title: "Message on Telegram", icon: "bubble", tone: "blue", hosts: ["t.me", "telegram.me"] },
  signal: { title: "Message on Signal", icon: "bubble", tone: "blue", hosts: ["signal.me", "signal.group"] },
  messenger: { title: "Message me", icon: "bubble", tone: "violet", hosts: ["m.me"] },
  discord: { title: "Join the Discord", icon: "bubble", tone: "violet", hosts: ["discord.gg", "discord.com"] },
  call: { title: "Call me", icon: "phone", tone: "green" },
  email: { title: "Email me", icon: "mail", tone: "blue" },
  map: { title: "Find us", icon: "pin", tone: "coral", hosts: ["maps.app.goo.gl", "maps.google.com", "maps.apple.com", "openstreetmap.org", "waze.com"] },
  paypal: { title: "Pay with PayPal", icon: "wallet", tone: "gold", hosts: ["paypal.me", "paypal.com"] },
  upi: { title: "Pay with UPI", icon: "wallet", tone: "gold" },
  pay: { title: "Pay me", icon: "wallet", tone: "gold", hosts: ["buy.stripe.com", "rzp.io", "razorpay.me", "pages.razorpay.com", "cash.app", "venmo.com", "revolut.me", "wise.com", "monzo.me"] },
  support: { title: "Support me", icon: "heart", tone: "coral", hosts: ["ko-fi.com", "buymeacoffee.com", "patreon.com", "opencollective.com"] },
  shop: { title: "Shop", icon: "bag", tone: "teal", hosts: ["etsy.com", "gumroad.com", "depop.com", "vinted.com", "amazon.com", "amazon.in"] },
  calendar: { title: "Book a time", icon: "calendar", tone: "teal", hosts: ["calendly.com", "cal.com"] },
  website: { title: "My website", icon: "globe", tone: "blue" },
} satisfies Record<string, Kind>;

export type LinkKind = keyof typeof KINDS;
export const kindOf = (kind: LinkKind): Kind => KINDS[kind];

const PHONE_LINK = /^tel:\+?\d{5,15}$/;
const MAIL_LINK = /^mailto:[^\s@?&]+@[^\s@?&]+\.[^\s@?&]{2,}$/;
const UPI_ID = /^[\w.-]{2,64}@[A-Za-z][A-Za-z0-9]{1,31}$/;
const UPI_LINK = /^upi:\/\/pay\?[A-Za-z0-9._~%+&=@-]+$/;

/** Web, phone, email and UPI addresses only, so a button can never run a script. */
export function safeLink(raw: string | null | undefined): string | null {
  const value = (raw ?? "").trim();
  if (/^tel:/i.test(value)) return PHONE_LINK.test(value) ? value : null;
  if (/^mailto:/i.test(value)) return MAIL_LINK.test(value) ? value : null;
  if (/^upi:/i.test(value)) return UPI_LINK.test(value) && /[?&]pa=[^&]+/.test(value) ? value : null;
  return safeUrl(value);
}

const bareHost = (u: URL) => u.hostname.toLowerCase().replace(/^www\./, "");

export function linkKind(url: string): LinkKind {
  if (url.startsWith("tel:")) return "call";
  if (url.startsWith("mailto:")) return "email";
  if (url.startsWith("upi:")) return "upi";
  try {
    const u = new URL(url);
    const host = bareHost(u);
    if (/^google\.[a-z.]+$/.test(host) && u.pathname.startsWith("/maps")) return "map";
    if (host === "goo.gl" && u.pathname.startsWith("/maps")) return "map";
    const found = (Object.keys(KINDS) as LinkKind[]).find((k) => (KINDS[k] as Kind).hosts?.includes(host));
    if (found) return found;
    if (host.endsWith(".etsy.com") || host.endsWith(".myshopify.com") || host.endsWith(".gumroad.com")) return "shop";
  } catch {
    // Not an address the browser can read.
  }
  return "website";
}

/** A plus stays a plus: in a path it is part of a phone number. */
const decode = (text: string) => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};

/** The small line under a button's name: the handle, number or place it leads to. */
export function linkDetail(url: string): string {
  const kind = linkKind(url);
  if (kind === "call") return url.slice(4);
  if (kind === "email") return url.slice(7);
  if (kind === "upi") return decode(/[?&]pa=([^&]+)/.exec(url)?.[1] ?? "");
  try {
    const u = new URL(url);
    const parts = u.pathname.split("/").filter(Boolean);
    const first = decode(parts[0] ?? "").replace(/^@/, "");
    if (kind === "whatsapp" && /^\d{6,15}$/.test(first)) return `+${first}`;
    if (kind === "map") return u.searchParams.get("query") ?? u.searchParams.get("q") ?? "Open the map";
    if (["instagram", "tiktok", "x", "threads", "telegram", "github", "twitch", "snapchat", "pinterest", "letterboxd", "soundcloud"].includes(kind)) {
      const name = kind === "snapchat" && parts[0] === "add" ? parts[1] ?? "" : first;
      if (name.startsWith("+")) return name;
      if (name && !["p", "reel", "watch", "joinchat"].includes(name)) return `@${name}`;
    }
    if (kind === "youtube" && parts[0]?.startsWith("@")) return `@${first}`;
    if (kind === "linkedin" && ["in", "company"].includes(parts[0]) && parts[1]) return `@${decode(parts[1])}`;
    if (kind === "paypal" && bareHost(u) === "paypal.me" && first) return `paypal.me/${first}`;
    return bareHost(u);
  } catch {
    return url;
  }
}

export const newLinkId = () => Math.random().toString(36).slice(2, 10);

/** What a pasted or typed thing turns into. */
export interface Made {
  url: string;
  title: string;
  /** Shown on the choice when there is more than one thing it could be. */
  label: string;
}

const make = (url: string, label?: string): Made => {
  const kind = linkKind(url);
  const title = KINDS[kind].title;
  return { url, title, label: label ?? title };
};

const digits = (text: string) => text.replace(/\D/g, "");
/** "+44 (0)7700 900123" keeps its plus; "00 44…" is the same thing written another way. */
function phoneNumber(text: string): string | null {
  const plain = text.trim().replace(/\(0\)/g, "");
  if (!/^\+?[\d\s().-]{6,24}$/.test(plain)) return null;
  const n = digits(plain);
  if (n.length < 6 || n.length > 15) return null;
  if (plain.startsWith("+")) return `+${n}`;
  return n.startsWith("00") && n.length > 9 ? `+${n.slice(2)}` : n;
}

const mapFor = (place: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
const webAddress = (text: string) => (!/\s/.test(text) && /^(https?:\/\/)?[^/?#@]+\.[a-z]{2,}([/?#:]|$)/i.test(text) ? safeUrl(text) : null);
const handle = (text: string) => /^@?([\w.]{2,30})$/.exec(text)?.[1] ?? null;

/**
 * Paste and done: one result means it is certain, several mean the person picks,
 * none means it was not understood.
 */
export function readPaste(input: string): Made[] {
  const text = input.trim();
  if (!text) return [];
  if (/^(tel|mailto|upi):/i.test(text)) {
    const url = safeLink(text);
    return url ? [make(url)] : [];
  }
  if (/^[^\s@/:]+@[^\s@/]+\.[a-z]{2,}$/i.test(text)) return [make(`mailto:${text}`)];
  if (UPI_ID.test(text)) return [make(`upi://pay?pa=${text}`)];
  if (/^@[\w.]{2,30}$/.test(text)) {
    const name = text.slice(1);
    return [
      make(`https://instagram.com/${name}`, "Instagram"),
      make(`https://www.tiktok.com/@${name}`, "TikTok"),
      make(`https://x.com/${name}`, "X"),
      make(`https://t.me/${name}`, "Telegram"),
    ];
  }
  const number = phoneNumber(text);
  if (number) {
    const call = make(`tel:${number}`, "Phone call");
    if (!number.startsWith("+")) return [call];
    return [make(`https://wa.me/${number.slice(1)}`, "WhatsApp"), call, make(`https://t.me/${number}`, "Telegram")];
  }
  // A link with words around it, as apps often copy it.
  const inside = /https?:\/\/\S+/i.exec(text)?.[0];
  const url = webAddress(inside ?? text);
  if (url) return [make(url)];
  return /\s|,/.test(text) && text.length <= 120 ? [{ ...make(mapFor(text), "A place on the map") }] : [];
}

export type Quick = "whatsapp" | "telegram" | "call" | "map" | "email" | "paypal" | "upi" | "pay" | "website";

/** The everyday buttons, each asking for exactly the one thing it needs. */
export const QUICK: { id: Quick; name: string; ask: string; hint: string; type: "tel" | "text" | "email" | "url"; sample: string }[] = [
  { id: "whatsapp", name: "WhatsApp", ask: "Your number with country code", hint: "+44 7700 900123", type: "tel", sample: "https://wa.me/1" },
  { id: "telegram", name: "Telegram", ask: "Your username", hint: "@yourname", type: "text", sample: "https://t.me/a" },
  { id: "call", name: "Call", ask: "Phone number", hint: "+1 555 010 0123", type: "tel", sample: "tel:00000" },
  { id: "map", name: "Location", ask: "Address, shop name or map link", hint: "12 High Street, Leeds", type: "text", sample: "https://maps.google.com/" },
  { id: "email", name: "Email", ask: "Email address", hint: "you@example.com", type: "email", sample: "mailto:a@b.co" },
  { id: "paypal", name: "PayPal", ask: "Your PayPal.me name or link", hint: "paypal.me/yourname", type: "text", sample: "https://paypal.me/a" },
  { id: "upi", name: "UPI", ask: "Your UPI ID", hint: "name@bank", type: "text", sample: "upi://pay?pa=a@b" },
  { id: "pay", name: "Payment link", ask: "Any payment or tip link", hint: "Stripe, Razorpay, Ko-fi, Revolut…", type: "url", sample: "https://rzp.example/a" },
  { id: "website", name: "Website", ask: "Web address", hint: "yoursite.com", type: "url", sample: "https://example.com/" },
];

/** Turns what was typed under an everyday button into its link, or says why it cannot. */
export function quickLink(kind: Quick, input: string): Made | string {
  const text = input.trim();
  const done = (url: string | null, why: string, title?: string): Made | string => {
    if (!url) return why;
    const made = make(url);
    return title ? { ...made, title } : made;
  };
  switch (kind) {
    case "whatsapp": {
      if (webAddress(text) && linkKind(webAddress(text)!) === "whatsapp") return make(webAddress(text)!);
      const n = phoneNumber(text);
      return done(n?.startsWith("+") ? `https://wa.me/${n.slice(1)}` : null, "Start with + and your country code.");
    }
    case "telegram": {
      if (webAddress(text) && linkKind(webAddress(text)!) === "telegram") return make(webAddress(text)!);
      const n = phoneNumber(text);
      if (n?.startsWith("+")) return make(`https://t.me/${n}`);
      const name = handle(text);
      return done(name ? `https://t.me/${name}` : null, "Type your Telegram username.");
    }
    case "call": {
      const n = phoneNumber(text);
      return done(n ? `tel:${n}` : null, "That does not look like a phone number.");
    }
    case "map": {
      const url = webAddress(text);
      if (url) return done(linkKind(url) === "map" ? url : null, "Paste a map link, or type the address.");
      return done(text.length >= 3 && text.length <= 120 ? mapFor(text) : null, "Type the address or the place's name.");
    }
    case "email":
      return done(safeLink(`mailto:${text}`), "That does not look like an email address.");
    case "paypal": {
      const url = webAddress(text);
      if (url) return done(linkKind(url) === "paypal" ? url : null, "Paste a PayPal link, or type your PayPal.me name.");
      const name = handle(text);
      return done(name ? `https://paypal.me/${name}` : null, "Type your PayPal.me name.");
    }
    case "upi":
      return done(UPI_ID.test(text) ? `upi://pay?pa=${text}` : safeLink(text)?.startsWith("upi:") ? text : null, "A UPI ID looks like name@bank.");
    case "pay": {
      const url = webAddress(text);
      return done(url, "Paste the whole payment link.", url && linkKind(url) === "website" ? "Pay me" : undefined);
    }
    case "website":
      return done(webAddress(text), "Type a web address, like yoursite.com.");
  }
}

const OLD_ORDER = ["instagram", "spotify", "x", "youtube", "letterboxd", "custom"] as const;

/** The buttons a page shows. Pages made before there were buttons keep their old links. */
export function pageLinks(profile: Pick<Profile, "links" | "socials">): (LinkItem & { href: string })[] {
  const own = Array.isArray(profile.links) ? profile.links : [];
  const list: LinkItem[] = own.length
    ? own
    : OLD_ORDER.flatMap((key) => {
        const url = safeUrl(profile.socials?.[key]);
        return url ? [{ id: `s-${key}`, url, title: KINDS[linkKind(url)].title }] : [];
      });
  return list.flatMap((l) => {
    const href = safeLink(l?.url);
    return href && typeof l.id === "string" ? [{ ...l, href }] : [];
  });
}
