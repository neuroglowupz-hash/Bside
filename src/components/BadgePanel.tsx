"use client";

import { useEffect, useState } from "react";
import { myBadgeRequest, requestBadge } from "@/lib/data";
import type { BadgeRequest, Profile } from "@/lib/types";

/** Ask for the verified badge. The admin checks the Instagram bio by eye. */
export function BadgePanel({ profile, userId }: { profile: Profile; userId: string }) {
  const [request, setRequest] = useState<BadgeRequest | null>(null);
  const [handle, setHandle] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    myBadgeRequest(userId).then(setRequest);
  }, [userId]);

  if (profile.verified) return <p className="hint">Your page shows a verified badge for @{profile.verified_instagram}.</p>;
  if (request?.status === "pending") return <p className="hint">Waiting for the admin to check @{request.instagram}. Keep the link in your bio until then.</p>;

  async function ask() {
    const name = handle.trim().replace(/^@/, "");
    if (!/^[A-Za-z0-9._]{1,30}$/.test(name)) return setMessage("Type your Instagram username.");
    try {
      await requestBadge(name);
      setRequest({ instagram: name, status: "pending" });
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "The request did not send.");
    }
  }

  return (
    <>
      <p className="hint">
        First put <strong>mybside.in/{profile.username}</strong> in your Instagram bio. The admin checks it there.
      </p>
      {request?.status === "rejected" && <p className="hint">Last time the link was not found in the bio.</p>}
      <div className="row">
        <input value={handle} placeholder="your Instagram username" autoCapitalize="none" aria-label="Your Instagram username" onChange={(e) => setHandle(e.target.value)} />
        <button type="button" className="quiet" onClick={ask}>Ask for the badge</button>
      </div>
      <p className="form-note" role="status">{message}</p>
    </>
  );
}
