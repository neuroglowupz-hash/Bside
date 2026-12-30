"use client";

import { useState } from "react";
import { deletePage, exportPage } from "@/lib/extras";
import type { ProfileBundle } from "@/lib/types";

/** Take a copy of your page, or take it down. */
export function PageTools({ bundle, userId, onDeleted }: { bundle: ProfileBundle; userId: string; onDeleted: () => void }) {
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function remove() {
    setBusy(true);
    try {
      await deletePage(userId, bundle.profile.username);
      onDeleted();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "The page was not deleted. Try again.");
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="paper-button" onClick={() => { exportPage(bundle); setMessage("Your page's data was saved as a file."); }}>Download my page data</button>
      {sure ? (
        <div className="danger">
          <p>This takes down mybside.in/{bundle.profile.username} with its photos, notes and scores. It cannot be undone.</p>
          <button type="button" className="stamp-button" disabled={busy} onClick={remove}>Yes, delete everything</button>
          <button type="button" className="paper-button" onClick={() => setSure(false)}>Keep my page</button>
        </div>
      ) : (
        <button type="button" className="quiet" onClick={() => setSure(true)}>Delete my page</button>
      )}
      <p className="form-note" role="status">{message}</p>
    </>
  );
}
