import type { Metadata } from "next";
import { Landing } from "@/components/Landing";
import { HOME_DESCRIPTION, HOME_TITLE, pageMeta, SITE_URL } from "@/lib/seo";

export const metadata: Metadata = pageMeta("/", HOME_TITLE, HOME_DESCRIPTION, {
  url: "/opengraph-image",
  alt: "bside: more than a list of links",
});

/** Tells search engines the site's name and that the app is free. */
const schema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: "bside",
      alternateName: "mybside.in",
      description: HOME_DESCRIPTION,
    },
    {
      "@type": "WebApplication",
      name: "bside",
      url: `${SITE_URL}/`,
      description: HOME_DESCRIPTION,
      applicationCategory: "SocialNetworkingApplication",
      operatingSystem: "Any",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
  ],
};

export default function Home() {
  const first = ["sea", "picnic", "street", "avatar", "cover"];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      {first.map((name) => <link key={name} rel="preload" as="image" href={`/sample/${name}.webp`} />)}
      <Landing />
    </>
  );
}
