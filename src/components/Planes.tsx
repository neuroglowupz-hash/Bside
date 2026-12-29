"use client";

import { useEffect, useState } from "react";
import { ready } from "@/lib/device";
import { bump, readCounts } from "@/lib/extras";
import { cooldownLeft, startCooldown } from "@/lib/safety";
import type { Counts, Profile } from "@/lib/types";

const none: Counts = { visits: 0, planes: 0 };

/**
 * The totals shown on a page. On the live site the server's figures include
 * everything; a sample page starts from its own numbers and adds yours.
 */
function useCounts(profile: Profile, start: Counts, keep: boolean, countVisit: boolean) {
  const [counts, setCounts] = useState<Counts>(start);
  const sample = profile.id.startsWith("sample");
  const merged = (now: Counts) => (sample ? { visits: start.visits + now.visits, planes: start.planes + now.planes } : now);
  useEffect(() => {
    ready().then(() => {
      if (!keep) return setCounts(start);
      if (countVisit) return bump(profile, "visit").then((now) => setCounts(merged(now))).catch(() => {});
      setCounts(sample ? merged(readCounts(profile.username)) : start);
    });
  }, [keep, profile.id, profile.username]);
  return { counts, add: (now: Counts) => setCounts(merged(now)) };
}

/** One tap that says "thinking of you", with nothing to type. */
export function PaperPlane({ profile, start = none, keep }: { profile: Profile; start?: Counts; keep: boolean }) {
  const { counts, add } = useCounts(profile, start, keep, false);
  const [flight, setFlight] = useState(0);
  const [message, setMessage] = useState("");

  async function send() {
    if (keep && cooldownLeft(`plane:${profile.username}`)) return setMessage("Your plane is still in the air. Try again in a minute.");
    setFlight((n) => n + 1);
    setMessage("Sent. No words needed.");
    if (!keep) return;
    startCooldown(`plane:${profile.username}`);
    add(await bump(profile, "plane"));
  }

  return (
    <div className="planes">
      <button type="button" className="paper-button" onClick={send}>Send a paper plane</button>
      <p className="planes-count">{counts.planes} {counts.planes === 1 ? "plane has" : "planes have"} landed here</p>
      <p className="form-note" role="status">{message}</p>
      {flight > 0 && <span key={flight} className="plane-fly" aria-hidden="true" />}
    </div>
  );
}

/** The old web's hit counter. One visit a day from each device. */
export function VisitorCounter({ profile, start = none, keep }: { profile: Profile; start?: Counts; keep: boolean }) {
  const { counts } = useCounts(profile, start, keep, true);
  if (!counts.visits) return null;
  return (
    <p className="visitors" aria-label={`${counts.visits} visits`}>
      <span>visitor no.</span>
      <span className="digits" aria-hidden="true">
        {String(counts.visits).padStart(5, "0").split("").map((d, i) => <b key={i}>{d}</b>)}
      </span>
    </p>
  );
}
