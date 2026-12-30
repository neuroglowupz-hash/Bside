import { NextResponse } from "next/server";
import { searchAddress } from "@/lib/songs";

/**
 * Song search for phones that cannot ask Apple themselves. Only Apple's search
 * address is ever called, with the typed words as a parameter.
 */
export async function GET(request: Request) {
  const term = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 100);
  if (term.length < 2) return NextResponse.json({ results: [] });
  try {
    const res = await fetch(searchAddress(term), { signal: AbortSignal.timeout(6000), next: { revalidate: 86400 } });
    if (!res.ok) return NextResponse.json({ error: "Apple did not answer." }, { status: 502 });
    const data = (await res.json()) as { results?: Record<string, unknown>[] };
    // Pass on names and page addresses only.
    const results = (data.results ?? []).map(({ trackId, trackName, artistName, collectionName, trackViewUrl }) => ({
      trackId, trackName, artistName, collectionName, trackViewUrl,
    }));
    return NextResponse.json({ results });
  } catch {
    return NextResponse.json({ error: "Apple did not answer." }, { status: 502 });
  }
}
