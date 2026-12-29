"use client";

import { useState } from "react";
import { reportPage } from "@/lib/data";
import type { Profile } from "@/lib/types";

/** For pages pretending to be someone, or anything else the admin should see. */
export function ReportPage({ profile }: { profile: Profile }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");

  async function send() {
    try {
      await reportPage(profile, reason.trim());
      setMessage("Sent to the bside admin.");
      setOpen(false);
      setReason("");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "The report did not send.");
    }
  }

  return (
    <div className="report-page">
      {open ? (
        <>
          <input className="line-input" value={reason} maxLength={140} placeholder="what is wrong?" aria-label="What is wrong with this page" onChange={(e) => setReason(e.target.value)} />
          <button type="button" className="paper-button" onClick={send}>Send report</button>
        </>
      ) : (
        <button type="button" className="quiet" onClick={() => { setOpen(true); setMessage(""); }}>Report this page</button>
      )}
      <p className="form-note" role="status">{message}</p>
    </div>
  );
}
