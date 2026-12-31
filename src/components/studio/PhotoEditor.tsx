"use client";

import { useState } from "react";
import { MAX_PHOTOS, PHOTO_FILTERS, PHOTO_LAYOUTS, type Photo, type Profile } from "@/lib/types";

interface Props {
  photos: Photo[];
  profile: Profile;
  busy: boolean;
  set: (patch: Partial<Profile>) => void;
  /** Replaces the list; places are renumbered by the caller. */
  change: (next: (list: Photo[]) => Photo[]) => void;
  add: (files: FileList | null) => void;
  replace: (file: File | undefined, id: string) => void;
}

/** A contact sheet of up to nine prints. Tap one to caption, move or remove it. */
export function PhotoEditor({ photos, profile, busy, set, change, add, replace }: Props) {
  const [chosen, setChosen] = useState("");
  const at = photos.findIndex((p) => p.id === chosen);
  const photo = photos[at];
  const room = MAX_PHOTOS - photos.length;

  const move = (step: number) =>
    change((list) => {
      const next = [...list];
      const from = next.findIndex((p) => p.id === chosen);
      const to = from + step;
      if (from < 0 || to < 0 || to >= next.length) return list;
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    });

  return (
    <>
      <section className="panel">
        <div className="panel-head">
          <h2>Photos</h2>
          <span className="hint">{photos.length} of {MAX_PHOTOS}</span>
        </div>
        <div className="tiles">
          {photos.map((p, i) => (
            <button key={p.id} type="button" className="tile" aria-pressed={p.id === chosen} aria-label={`Photo ${i + 1}${p.caption ? `: ${p.caption}` : ""}`}
              onClick={() => setChosen(p.id === chosen ? "" : p.id)}>
              <img decoding="async" src={p.image_url} alt="" />
            </button>
          ))}
          {room > 0 && (
            <label className={`tile add ${photos.length ? "" : "first"}`}>
              <span aria-hidden="true">+</span>
              {busy ? "Adding" : photos.length ? "Add" : "Add photos"}
              <input type="file" accept="image/*" multiple disabled={busy} aria-label="Add photos" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
            </label>
          )}
        </div>
        {!photos.length && <p className="hint">Pick as many as you like, up to {MAX_PHOTOS}. They are made small on your phone first.</p>}
        {photos.length > 0 && !photo && <p className="hint">Tap a photo to write on it or move it.</p>}
        {photo && (
          <div className="photo-tools">
            <label className="field">Caption
              <input value={photo.caption} maxLength={60} placeholder="handwritten caption"
                onChange={(e) => change((list) => list.map((p) => (p.id === photo.id ? { ...p, caption: e.target.value } : p)))} />
            </label>
            <div className="chips">
              <button type="button" disabled={at === 0} onClick={() => move(-1)}>Move left</button>
              <button type="button" disabled={at === photos.length - 1} onClick={() => move(1)}>Move right</button>
              <label className="chip-file">Swap
                <input type="file" accept="image/*" aria-label="Swap this photo" onChange={(e) => { replace(e.target.files?.[0], photo.id); e.target.value = ""; }} />
              </label>
              <button type="button" onClick={() => { change((list) => list.filter((p) => p.id !== photo.id)); setChosen(""); }}>Remove</button>
            </div>
          </div>
        )}
      </section>

      <section className="panel">
        {profile.theme === "y2k_daisy" ? (
          <p className="hint">Your photos slide across the phone on your page, the first one first.</p>
        ) : (
          <>
            <h3>Layout</h3>
            <div className="chips" role="group" aria-label="Photo layout">
              {PHOTO_LAYOUTS.map((l) => (
                <button key={l.id} type="button" aria-pressed={profile.photo_layout === l.id} onClick={() => set({ photo_layout: l.id })}>{l.name}</button>
              ))}
            </div>
          </>
        )}
        <h3>Filter</h3>
        <div className={photos.length ? "filter-picks" : "chips"} role="group" aria-label="Photo filter">
          {PHOTO_FILTERS.map((f) => (
            <button key={f.id} type="button" className={`filter-${f.id}`} aria-pressed={profile.photo_filter === f.id} onClick={() => set({ photo_filter: f.id, analog_filter: f.id !== "none" })}>
              {/* Your own first photo, as each filter would print it. */}
              {photos.length > 0 && <span className="shot" aria-hidden="true"><img decoding="async" src={photos[0].image_url} alt="" /></span>}
              {f.name}
            </button>
          ))}
        </div>
        <label className="check"><input type="checkbox" checked={profile.date_stamp} onChange={(e) => set({ date_stamp: e.target.checked })} /> Old camera date on photos</label>
      </section>
    </>
  );
}
