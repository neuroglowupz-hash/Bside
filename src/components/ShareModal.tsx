"use client";

import { useEffect, useRef, useState } from "react";
import { Overlay } from "./Overlay";
import { pageLink } from "@/lib/site";

/** Shows a 1080x1920 card, ready to post as a story, with the page's link to copy. */
export function ShareModal({ title, username, path = "", draw, onClose }: {
  title: string;
  username: string;
  /** Where on their page the copied link should open, like "/quiz". */
  path?: string;
  draw: (canvas: HTMLCanvasElement) => Promise<void>;
  onClose: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");

  // Drawn once when the card opens; what is on it cannot change while it is open.
  useEffect(() => {
    if (!canvas.current) return;
    draw(canvas.current)
      .then(() => setReady(true))
      .catch((err: Error) => setMessage(err.message));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const name = `bside-${username || "story"}.png`;

  function withBlob(use: (blob: Blob) => void) {
    canvas.current?.toBlob((blob) => (blob ? use(blob) : setMessage("Could not save the card.")), "image/png");
  }

  const download = () =>
    withBlob((blob) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      setMessage("Card downloaded.");
    });

  // Phones can hand the picture straight to Instagram and others.
  const send = () =>
    withBlob(async (blob) => {
      const file = new File([blob], name, { type: "image/png" });
      try {
        if (!navigator.canShare?.({ files: [file] })) return download();
        await navigator.share({ files: [file] });
      } catch {
        setMessage("Sharing was closed. You can download the card instead.");
      }
    });

  async function copy() {
    const full = pageLink(username) + path;
    try {
      await navigator.clipboard.writeText(full);
      setMessage("Link copied. Add it to your story as a link sticker.");
    } catch {
      setMessage(`Copy this link: ${full}`);
    }
  }

  return (
    <Overlay>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
        <div className="modal-paper cut" onClick={(e) => e.stopPropagation()}>
          <h2>{title}</h2>
          {!ready && !message && <p className="drawing-card" role="status">Drawing your card</p>}
          <canvas ref={canvas} className="story-canvas" aria-label={`Story card for mybside.in/${username}`} />
          <div className="modal-actions">
            <button type="button" className="stamp-button" disabled={!ready} onClick={send}>Share</button>
            <button type="button" className="paper-button" disabled={!ready} onClick={download}>Download</button>
            <button type="button" className="paper-button" onClick={copy}>Copy link</button>
            <button type="button" className="paper-button" autoFocus onClick={onClose}>Close</button>
          </div>
          <p className="form-note" role="status">{message}</p>
        </div>
      </div>
    </Overlay>
  );
}
