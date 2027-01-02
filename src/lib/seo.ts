import type { Metadata } from "next";

/** The one address search engines should list. mybside.in without www redirects here. */
export const SITE_URL = "https://www.mybside.in";

export const HOME_TITLE = "bside: more than a list of links | free link in bio page";
export const HOME_DESCRIPTION =
  "A free Linktree alternative: your links, photos and a song on one nostalgic page, with a wall your friends can sign. No account needed.";

/** Title, description, canonical address and share tags for a page meant to be found. */
export function pageMeta(path: string, title: string, description: string, image: { url: string; alt: string }): Metadata {
  const images = [{ ...image, width: 1200, height: 630 }];
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: "bside", type: "website", images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
