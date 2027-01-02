import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

// The sign-in, editor and admin screens stay crawlable so their "noindex" can be read.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: "/api/" }, sitemap: `${SITE_URL}/sitemap.xml` };
}
