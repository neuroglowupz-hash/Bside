"use client";

import { useState } from "react";
import { LinkBadge } from "./LinkBadge";
import { tapLink } from "@/lib/data";
import { kindOf, linkDetail, linkKind, pageLinks } from "@/lib/links";
import type { Profile } from "@/lib/types";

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
        {links.map((l) => (
          <a key={l.id} className="stamp-link" href={l.href} {...outward(l.href)} onClick={() => tapped(l.id, l.href)}>
            <span className="stamp-paper">
              <span className="stamp-art">
                <LinkBadge url={l.href} />
              </span>
              <span className="stamp-name">{l.title}</span>
            </span>
          </a>
        ))}
      </nav>
    );
  }

  return (
    <nav className="gels" aria-label="Links">
      {links.map((l) => {
        const kind = kindOf(linkKind(l.href));
        return (
          <a key={l.id} className="gel" href={l.href} {...outward(l.href)} onClick={() => tapped(l.id, l.href)}>
            <LinkBadge url={l.href} />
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
