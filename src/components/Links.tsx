"use client";

import { useState } from "react";
import { Art } from "./Art";
import { LinkIcon } from "./LinkIcon";
import { linkMotif } from "@/lib/art";
import { tapLink } from "@/lib/data";
import { kindOf, linkDetail, linkKind, pageLinks, type LinkKind } from "@/lib/links";
import type { Profile, SocialKey } from "@/lib/types";

/** The paper themes draw their links as postage stamps, with the drawings they already had. */
const STAMPS: Partial<Record<LinkKind, { motif: SocialKey; ink: string; tint: string }>> = {
  instagram: { motif: "instagram", ink: "#8d3f55", tint: "#f0d3d0" },
  spotify: { motif: "spotify", ink: "#2f5d3a", tint: "#d5e2c6" },
  x: { motif: "x", ink: "#33486b", tint: "#d3dfea" },
  youtube: { motif: "youtube", ink: "#9a3a2b", tint: "#f2d6bd" },
  letterboxd: { motif: "letterboxd", ink: "#6a4b2a", tint: "#eddfb8" },
};
const PLAIN = { motif: "custom" as SocialKey, ink: "#3b2a20", tint: "#e4dccb" };

interface Props {
  profile: Profile;
  /** False in the editor's preview, where a tap is not a visit. */
  keep: boolean;
  /** Big glossy buttons (Clean Y2K) instead of stamps. */
  buttons: boolean;
}

export function Links({ profile, keep, buttons }: Props) {
  const [copied, setCopied] = useState("");
  const links = pageLinks(profile);
  if (!links.length) return null;

  const tapped = (id: string, url: string) => {
    if (!keep) return;
    tapLink(profile, id);
    // A computer has no UPI app to open, so the ID is copied as well.
    if (linkKind(url) === "upi") {
      navigator.clipboard?.writeText(linkDetail(url)).then(() => setCopied(id), () => {});
    }
  };
  const outward = (url: string) => (/^https?:/.test(url) ? { target: "_blank", rel: "noopener noreferrer me" } : {});

  if (!buttons) {
    return (
      <nav className="stamps" aria-label="Links">
        {links.map((l) => {
          const look = STAMPS[linkKind(l.href)] ?? PLAIN;
          return (
            <a key={l.id} className="stamp-link" href={l.href} {...outward(l.href)} onClick={() => tapped(l.id, l.href)}>
              <span className="stamp-paper">
                <span className="stamp-art" style={{ background: look.tint }}>
                  <Art svg={linkMotif(look.motif, look.ink)} />
                </span>
                <span className="stamp-name">{l.title}</span>
              </span>
            </a>
          );
        })}
      </nav>
    );
  }

  return (
    <nav className="gels" aria-label="Links">
      {links.map((l) => {
        const kind = kindOf(linkKind(l.href));
        return (
          <a key={l.id} className={`gel tone-${kind.tone}`} href={l.href} {...outward(l.href)} onClick={() => tapped(l.id, l.href)}>
            <span className="orb"><LinkIcon name={kind.icon} /></span>
            <span className="gel-words">
              <strong>{l.title || kind.title}</strong>
              <small>{copied === l.id ? "UPI ID copied" : linkDetail(l.href)}</small>
            </span>
            <span className="gel-go" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m9 5 7 7-7 7" /></svg>
            </span>
          </a>
        );
      })}
    </nav>
  );
}
