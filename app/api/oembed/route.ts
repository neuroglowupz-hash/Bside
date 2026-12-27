import { NextResponse } from "next/server";
import { safeUrl } from "@/lib/validation";

/**
 * Lightweight zero-API-key oEmbed proxy for Spotify and YouTube tracks.
 * Avoids browser CORS restrictions while strictly allowlisting Spotify/YouTube hosts.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawUrl = searchParams.get("url");
  const cleaned = safeUrl(rawUrl);

  if (!cleaned) {
    return NextResponse.json({ error: "Enter a valid URL" }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
  }

  const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
  let endpoint: string | null = null;
  let provider: "spotify" | "youtube" | null = null;

  if (host === "open.spotify.com") {
    provider = "spotify";
    endpoint = `https://open.spotify.com/oembed?url=${encodeURIComponent(cleaned)}`;
  } else if (
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "music.youtube.com" ||
    host === "youtu.be"
  ) {
    provider = "youtube";
    endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(cleaned)}&format=json`;
  }

  if (!endpoint || !provider) {
    return NextResponse.json(
      { error: "Only Spotify or YouTube links support auto-fill" },
      { status: 400 }
    );
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const res = await fetch(endpoint, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
      next: { revalidate: 3600 },
    });
    clearTimeout(timeout);

    if (!res.ok) {
      return NextResponse.json(
        { error: "Could not fetch track details from provider" },
        { status: 502 }
      );
    }

    const payload = (await res.json()) as {
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
    };

    let title = (payload.title || "").trim();
    let artist = (payload.author_name || "").trim();

    // Spotify oEmbed titles sometimes return "Track Name - Artist" or clean title
    if (provider === "spotify" && !artist && title.includes(" - ")) {
      const [left, ...rest] = title.split(" - ");
      title = left.trim();
      artist = rest.join(" - ").trim();
    }

    // YouTube oEmbed titles often follow "Artist - Song Title (Official Video)"
    if (provider === "youtube") {
      const cleanedTitle = title
        .replace(/\s*[\(\[](official|lyric|music|audio|video|hd|4k).*?[\)\]]/gi, "")
        .trim();
      if (cleanedTitle.includes(" - ")) {
        const [maybeArtist, ...rest] = cleanedTitle.split(" - ");
        if (maybeArtist.trim().length < 40 && rest.join(" - ").trim().length > 0) {
          artist = maybeArtist.trim();
          title = rest.join(" - ").trim();
        } else {
          title = cleanedTitle;
        }
      } else {
        title = cleanedTitle;
      }
      artist = artist.replace(/\s*-\s*Topic$/i, "").replace(/VEVO$/i, "").trim();
    }

    return NextResponse.json({
      provider,
      title: title || "Untitled Track",
      artist: artist || (provider === "spotify" ? "Spotify" : "YouTube"),
      cover_url: payload.thumbnail_url || undefined,
      url: cleaned,
    });
  } catch {
    return NextResponse.json(
      { error: "Provider unreachable — fill in title and artist manually" },
      { status: 504 }
    );
  }
}
