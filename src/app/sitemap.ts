import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

// Only the app's own public pages. People's pages are left out on purpose.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${SITE_URL}/` }, { url: `${SITE_URL}/make` }];
}
