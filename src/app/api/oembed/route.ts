import { NextResponse } from "next/server";
import { songSource } from "@/lib/songs";

/**
 * Song title and cover from Spotify's and YouTube's free public oEmbed.
 * We only ever call those two fixed addresses; the visitor's link is passed
 * along as a parameter, never fetched directly.
 */
export async function GET(request: Request) {
  const found = songSource(new URL(request.url).searchParams.get("url") ?? "");
  if (!found) return NextResponse.json({ error: "Only Spotify or YouTube links work." }, { status: 400 });

  const endpoint =
    found.source === "spotify"
      ? `https://open.spotify.com/oembed?url=${encodeURIComponent(found.url)}`
      : `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(found.url)}`;

  try {
    const res = await fetch(endpoint, { signal: AbortSignal.timeout(6000), next: { revalidate: 86400 } });
    if (!res.ok) return NextResponse.json({ error: "That song was not found." }, { status: 404 });
    const data = (await res.json()) as { title?: string; author_name?: string; thumbnail_url?: string };
    return NextResponse.json({
      url: found.url,
      title: String(data.title ?? "").slice(0, 80),
      // Spotify's oEmbed has no artist name, so that one is typed by hand.
      artist: String(data.author_name ?? "").replace(/ - Topic$/, "").slice(0, 80),
      art: data.thumbnail_url?.startsWith("https://") ? data.thumbnail_url : null,
    });
  } catch {
    return NextResponse.json({ error: "The song service did not answer. Type the details yourself." }, { status: 502 });
  }
}
