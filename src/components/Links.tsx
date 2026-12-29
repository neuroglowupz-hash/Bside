import { Art } from "./Art";
import { linkMotif } from "@/lib/art";
import { safeUrl } from "@/lib/safety";
import type { SocialKey, Socials } from "@/lib/types";

export const LINK_KINDS: { key: SocialKey; name: string; ink: string; tint: string }[] = [
  { key: "instagram", name: "Instagram", ink: "#8d3f55", tint: "#f0d3d0" },
  { key: "spotify", name: "Spotify", ink: "#2f5d3a", tint: "#d5e2c6" },
  { key: "x", name: "X", ink: "#33486b", tint: "#d3dfea" },
  { key: "youtube", name: "YouTube", ink: "#9a3a2b", tint: "#f2d6bd" },
  { key: "letterboxd", name: "Letterboxd", ink: "#6a4b2a", tint: "#eddfb8" },
  { key: "custom", name: "My link", ink: "#3b2a20", tint: "#e4dccb" },
];

export function Links({ socials }: { socials: Socials }) {
  const filled = LINK_KINDS.flatMap((k) => {
    const href = safeUrl(socials[k.key]);
    return href ? [{ ...k, href }] : [];
  });
  if (!filled.length) return null;
  return (
    <nav className="stamps" aria-label="Links">
      {filled.map((k) => (
        <a key={k.key} className="stamp-link" href={k.href} target="_blank" rel="noopener noreferrer me">
          <span className="stamp-paper">
            <span className="stamp-art" style={{ background: k.tint }}>
              <Art svg={linkMotif(k.key, k.ink)} />
            </span>
            <span className="stamp-name">{k.name}</span>
          </span>
        </a>
      ))}
    </nav>
  );
}
