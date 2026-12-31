"use client";

import { useEffect, useState } from "react";
import { Art } from "./Art";
import { postageStamp, waxSeal } from "@/lib/art";
import type { Profile } from "@/lib/types";

function localTime(timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone }).format(new Date());
  } catch {
    return "";
  }
}

export function ProfileHeader({ profile }: { profile: Profile }) {
  // Filled in after the page loads, so server and browser never disagree about the minute.
  const [time, setTime] = useState("");
  useEffect(() => {
    const tick = () => setTime(localTime(profile.timezone));
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, [profile.timezone]);

  return (
    <header className="who">
      {profile.stickers.includes("postage_stamp") && <Art svg={postageStamp()} className="who-stamp" />}
      {profile.stickers.includes("wax_seal") && <Art svg={waxSeal()} className="who-seal" />}
      <div className="avatar cut">
        {profile.avatar_url ? (
          <img decoding="sync" src={profile.avatar_url} alt={`${profile.display_name || profile.username}'s picture`} />
        ) : (
          <span>{(profile.display_name || profile.username).slice(0, 1).toUpperCase()}</span>
        )}
      </div>
      <p className="handle">@{profile.username}</p>
      <h1>{profile.display_name || profile.username}</h1>
      {profile.verified && /^[A-Za-z0-9._]{1,30}$/.test(profile.verified_instagram) && (
        <a className="verified" href={`https://instagram.com/${profile.verified_instagram}`} target="_blank" rel="noopener noreferrer">
          <Art svg={waxSeal("#33486b")} />
          Verified, @{profile.verified_instagram}
        </a>
      )}
      <p className="status">
        {profile.status_text.trim()}
        {time && <span className="clock">{profile.status_text.trim() && <span className="clock-join">, </span>}{time} there</span>}
      </p>
    </header>
  );
}
