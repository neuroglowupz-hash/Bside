"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { addRollPhoto, readDemoRoll, readReported, reportItem } from "@/lib/data";
import { isAhead, shortDate } from "@/lib/dates";
import { blobToDataUrl, compressPhoto } from "@/lib/image";
import { getItem, ready, setItem } from "@/lib/device";
import { hasProfanity } from "@/lib/safety";
import { isLive } from "@/lib/supabase";
import type { Profile, RollPhoto } from "@/lib/types";

/** Friends add a photo; like film, it shows the next day. */
export function PhotoRoll({ profile, roll, developing, keep }: { profile: Profile; roll: RollPhoto[]; developing: number; keep: boolean }) {
  const [mine, setMine] = useState<RollPhoto[]>([]);
  const [picked, setPicked] = useState<{ blob: Blob; dataUrl: string } | null>(null);
  const [caption, setCaption] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [hidden, setHidden] = useState<string[]>([]);
  const [asking, setAsking] = useState("");
  const owner = profile.display_name || profile.username;
  const form = useRef<HTMLFormElement>(null);

  // The form opens above the photo strip, so bring it into view.
  useEffect(() => {
    if (picked) form.current?.scrollIntoView?.({ behavior: "smooth", block: "center" });
  }, [picked]);

  useEffect(() => {
    ready().then(() => {
      if (keep && (!isLive || profile.id.startsWith("sample"))) setMine(readDemoRoll(profile.username));
      setHidden(readReported());
      setName(getItem("bside:name") ?? "");
    });
  }, [keep, profile.id, profile.username]);

  async function pick(file: File | undefined) {
    if (!file) return;
    setMessage("Loading your photo");
    try {
      const blob = await compressPhoto(file);
      setPicked({ blob, dataUrl: await blobToDataUrl(blob) });
      setMessage("");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "That photo could not be read.");
    }
  }

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!picked || busy) return;
    const author_name = name.trim().slice(0, 24) || "anon";
    if (hasProfanity(`${author_name} ${caption}`)) return setMessage("Keep it kind. Change the wording and try again.");
    setBusy(true);
    try {
      const saved = await addRollPhoto(profile, { ...picked, author_name, caption: caption.trim() }, keep);
      setMine((list) => [saved, ...list]);
      if (author_name !== "anon") setItem("bside:name", author_name);
      setPicked(null);
      setCaption("");
      setMessage(`Added. It shows from tomorrow, once ${owner} approves it.`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function report(photo: RollPhoto) {
    if (asking !== photo.id) return setAsking(photo.id);
    try {
      await reportItem(profile, "photo", photo.id, keep, { author: photo.author_name, text: photo.caption || "a photo" });
      setHidden((h) => [...h, photo.id]);
      setMessage(`Reported. ${owner} will check it.`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "The report did not send.");
    }
    setAsking("");
  }

  if (!profile.roll_enabled) return null;
  const developed = (p: RollPhoto) => p.is_approved && !isAhead(p.shows_at);
  const shown = [...mine.filter(developed), ...roll].filter((p) => !hidden.includes(p.id));
  const waiting = mine.filter((p) => !developed(p));

  return (
    <section className="roll" aria-label="Friends' photo roll">
      <h2 className="section-title">Friends&rsquo; roll</h2>
      <p className="roll-note">Add a photo of you two. It develops overnight.</p>

      {picked ? (
        <form ref={form} className="roll-form cut" onSubmit={add}>
          <span className="shot"><img decoding="sync" src={picked.dataUrl} alt="The photo you picked" /></span>
          <input className="line-input" value={caption} maxLength={60} placeholder="caption" aria-label="Caption" onChange={(e) => setCaption(e.target.value)} />
          <input className="line-input" value={name} maxLength={24} placeholder="your name (anon)" aria-label="Your nickname, optional" onChange={(e) => setName(e.target.value)} />
          <div className="roll-buttons">
            <button type="submit" className="stamp-button" disabled={busy}>{busy ? "Sending" : "Add to the roll"}</button>
            <button type="button" className="paper-button" onClick={() => setPicked(null)}>Not this one</button>
          </div>
        </form>
      ) : null}

      <ul className="reel-row">
        <li>
          <label className="roll-add cut">
            <span aria-hidden="true">+</span>
            Add your photo
            <input type="file" accept="image/*" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        </li>
        {waiting.map((p) => (
          <li key={p.id}>
            <figure className="roll-shot developing cut">
              <span className="shot"><img decoding="sync" src={p.image_url} alt="Your photo, still developing" /></span>
              <figcaption>developing</figcaption>
            </figure>
          </li>
        ))}
        {developing > 0 && (
          <li>
            <figure className="roll-shot developing cut">
              <span className="shot" />
              <figcaption>{developing} more tomorrow</figcaption>
            </figure>
          </li>
        )}
        {shown.map((p) => (
          <li key={p.id}>
            <figure className="roll-shot cut">
              <span className="shot"><img decoding="sync" src={p.image_url} alt={p.caption || `Photo from ${p.author_name}`} /></span>
              <figcaption>
                <span className="roll-caption">{p.caption}</span>
                <span className="signed">{p.author_name}, {shortDate(p.created_at, profile.timezone)}</span>
              </figcaption>
            </figure>
            <div className="slip-actions">
              <button type="button" onClick={() => report(p)}>{asking === p.id ? "Tap again to report" : "Report"}</button>
            </div>
          </li>
        ))}
      </ul>
      <p className="form-note" role="status">{message}</p>
    </section>
  );
}
