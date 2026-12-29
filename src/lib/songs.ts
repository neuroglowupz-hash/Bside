export type SongSource = "spotify" | "youtube";

/** Accepts only Spotify and YouTube links; anything else returns null. */
export function songSource(raw: string): { source: SongSource; url: string } | null {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:") return null;
    const host = u.hostname.toLowerCase();
    if (host === "open.spotify.com") return { source: "spotify", url: u.toString() };
    if (["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be"].includes(host)) {
      return { source: "youtube", url: u.toString() };
    }
    return null;
  } catch {
    return null;
  }
}

export interface SongMeta {
  url: string;
  title: string;
  artist: string;
  art: string | null;
}

export interface SongLink {
  source: SongSource;
  url: string;
  /** What to call it until you type the real name. */
  label: string;
  /** Address for the small player, shown on the live site only. */
  embed: string | null;
  /** YouTube gives a cover picture at a fixed address, with no lookup. */
  art: string | null;
}

const ID = /^[A-Za-z0-9_-]+$/;

/** Read what a Spotify or YouTube link points to, without asking anyone. */
export function readSongLink(raw: string): SongLink | null {
  const found = songSource(raw.trim().replace(/^http:\/\//i, "https://"));
  if (!found) return null;
  const u = new URL(found.url);
  const parts = u.pathname.split("/").filter(Boolean);
  if (found.source === "spotify") {
    if (parts[0]?.startsWith("intl-")) parts.shift();
    const [kind, id] = parts;
    const known = ["track", "album", "playlist", "episode", "artist", "show"].includes(kind) && !!id && ID.test(id);
    return {
      ...found,
      label: known ? `A Spotify ${kind}` : "A song on Spotify",
      embed: known ? `https://open.spotify.com/embed/${kind}/${id}` : null,
      art: null,
    };
  }
  const video = u.hostname === "youtu.be" ? parts[0] : parts[0] === "shorts" || parts[0] === "live" ? parts[1] : u.searchParams.get("v");
  const list = u.searchParams.get("list");
  if (video && ID.test(video)) {
    return {
      ...found,
      label: "A YouTube video",
      embed: `https://www.youtube-nocookie.com/embed/${video}?autoplay=1`,
      art: `https://i.ytimg.com/vi/${video}/hqdefault.jpg`,
    };
  }
  const listed = list && ID.test(list) ? `https://www.youtube-nocookie.com/embed/videoseries?list=${list}` : null;
  return { ...found, label: listed ? "A YouTube playlist" : "A song on YouTube", embed: listed, art: null };
}

/** "Title - Artist" or "Title by Artist", with or without a link beside it. */
export function splitSongText(text: string): { link: SongLink | null; title: string; artist: string } {
  const address = /https?:\/\/\S+/i.exec(text)?.[0] ?? "";
  const link = address ? readSongLink(address) : null;
  const rest = text.replace(address, " ").replace(/\s+/g, " ").replace(/^[\s"'“”|:-]+|[\s"'“”|:-]+$/g, "");
  const [, title = rest, artist = ""] = /^(.+?)(?: [-–—] | by )(.+)$/i.exec(rest) ?? [];
  return { link, title: title.slice(0, 80), artist: artist.slice(0, 80) };
}

export const MAX_SONG_BYTES = 6 * 1024 * 1024;

/** Most phones name music files "Artist - Title". */
export function fromFileName(name: string): { title: string; artist: string } {
  const plain = name.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/_/g, " ").trim();
  const [, artist = "", title = plain] = /^(.+?) [-–—] (.+)$/.exec(plain) ?? [];
  return { title: title.slice(0, 80), artist: artist.slice(0, 80) };
}

export async function lookUpSong(url: string): Promise<SongMeta | null> {
  if (!songSource(url)) return null;
  try {
    const res = await fetch(`/api/oembed?url=${encodeURIComponent(url.trim())}`);
    return res.ok ? ((await res.json()) as SongMeta) : null;
  } catch {
    return null;
  }
}
