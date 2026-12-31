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

export type LinkSource = SongSource | "apple" | "instagram";

export interface SongLink {
  source: LinkSource;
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

/** Instagram posts, reels and audio pages. Only posts and reels can be shown on the page. */
function readInstagramLink(u: URL): SongLink | null {
  const parts = u.pathname.split("/").filter(Boolean);
  const plain = { source: "instagram" as const, url: `https://www.instagram.com${u.pathname}`, art: null };
  if (parts[0] === "reels" && parts[1] === "audio") return { ...plain, label: "A sound on Instagram", embed: null };
  // Both instagram.com/reel/CODE and instagram.com/someone/reel/CODE.
  const at = parts.findIndex((p, i) => i < 2 && ["p", "reel", "reels", "tv"].includes(p));
  const code = at < 0 ? undefined : parts[at + 1];
  if (!code || !ID.test(code)) return null;
  const kind = parts[at] === "reels" ? "reel" : parts[at];
  return {
    ...plain,
    url: `https://www.instagram.com/${kind}/${code}/`,
    label: kind === "p" ? "An Instagram post" : "An Instagram reel",
    embed: `https://www.instagram.com/${kind}/${code}/embed/`,
  };
}

/** Apple's official player lives at the same path on its embed host. */
function appleEmbed(u: URL): string | null {
  const [country, kind] = u.pathname.split("/").filter(Boolean);
  if (!/^[a-z]{2}$/.test(country ?? "") || !["album", "song", "playlist", "music-video"].includes(kind)) return null;
  const track = u.searchParams.get("i") ?? "";
  return `https://embed.music.apple.com${u.pathname}${/^\d+$/.test(track) ? `?i=${track}` : ""}`;
}

/**
 * Everything the pinned song can point to. The wall takes Spotify and YouTube
 * only (the database checks that), so it keeps using readSongLink.
 */
export function readPinnedLink(raw: string): SongLink | null {
  const known = readSongLink(raw);
  if (known) return known;
  try {
    const u = new URL(raw.trim().replace(/^http:\/\//i, "https://"));
    if (u.protocol !== "https:") return null;
    const host = u.hostname.toLowerCase();
    if (host === "instagram.com" || host === "www.instagram.com") return readInstagramLink(u);
    if (host === "music.apple.com" && u.pathname.length > 1) {
      return { source: "apple", url: u.toString(), label: "A song on Apple Music", embed: appleEmbed(u), art: null };
    }
    return null;
  } catch {
    return null;
  }
}

export interface FoundSong {
  id: number;
  url: string;
  title: string;
  artist: string;
  album: string;
}

/** Apple's answer to a search, keeping only names and the page address. No clips, no covers. */
export function readSearch(data: unknown): FoundSong[] {
  const results = (data as { results?: unknown })?.results;
  if (!Array.isArray(results)) return [];
  return results.flatMap((r: Record<string, unknown>) => {
    const link = readPinnedLink(String(r.trackViewUrl ?? ""));
    if (link?.source !== "apple" || !r.trackName) return [];
    return [{
      id: Number(r.trackId),
      url: link.url,
      title: String(r.trackName).slice(0, 80),
      artist: String(r.artistName ?? "").slice(0, 80),
      album: String(r.collectionName ?? "").slice(0, 80),
    }];
  });
}

export function searchAddress(term: string): string {
  return `https://itunes.apple.com/search?${new URLSearchParams({ term, country: "in", media: "music", entity: "song", limit: "6" })}`;
}

const searched = new Map<string, FoundSong[]>();

/**
 * Search from the visitor's own phone, so each person has their own share of
 * Apple's limit. Some phones refuse that, so our server asks for them then.
 */
export async function searchSongs(term: string, signal: AbortSignal): Promise<FoundSong[]> {
  const key = term.toLowerCase();
  const kept = searched.get(key);
  if (kept) return kept;
  const ask = async (address: string) => {
    const res = await fetch(address, { signal });
    if (!res.ok) throw new Error(String(res.status));
    return readSearch(await res.json());
  };
  let found: FoundSong[];
  try {
    found = await ask(searchAddress(term));
  } catch (error) {
    if (signal.aborted) throw error;
    found = await ask(`/api/songs?q=${encodeURIComponent(term)}`);
  }
  searched.set(key, found);
  return found;
}

/** "Title - Artist" or "Title by Artist", with or without a link beside it. */
export function splitSongText(text: string, read = readSongLink): { link: SongLink | null; title: string; artist: string } {
  const address = /https?:\/\/\S+/i.exec(text)?.[0] ?? "";
  const link = address ? read(address) : null;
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
